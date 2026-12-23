import { expect, type Page } from '@playwright/test'

/** What the visitor types. Nothing of it may show in the demo mailbox. */
export const ANSWERS = {
  description: 'Une bibliothèque en chêne sur mesure, 3 m de long, dans le salon.',
  commune: 'Seynod (74600)',
  name: 'Ophélie Vasseur',
  phone: '06 39 98 12 34',
  email: 'ophelie.vasseur@example.com',
}
export type Answers = typeof ANSWERS

/** Each step is recognised by its question: the heading that takes the focus. */
export const QUESTIONS = [
  /Quel type de travaux/,
  /Parlez-nous de votre projet/,
  /Avez-vous des photos/,
  /Quel budget envisagez-vous/,
  /Quand démarrer les travaux/,
  /Comment vous joindre/,
  /Tout est bon/,
] as const

export async function expectStep(page: Page, step: number): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(QUESTIONS[step - 1] ?? '')
}

export async function next(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continuer', exact: true }).click()
}

/** Clicks the tile around the radio: the radio itself is only there for the keyboard. */
export async function choose(page: Page, name: string | RegExp): Promise<void> {
  const radio = page.getByRole('radio', { name })
  await page.locator('label').filter({ has: radio }).click()
  await expect(radio).toBeChecked()
}

export const sendButton = (page: Page) => page.getByRole('button', { name: 'Envoyer ma demande' })

export type QuoteOptions = {
  answers?: Answers
  /** The path of a photo to join. */
  photo?: string
  /** Called on each step, once it shows. */
  onStep?: (step: number) => Promise<void>
}

/** Answers the first six steps, and stops on the seventh: the recap and the consent. */
export async function answerQuoteForm(
  page: Page,
  { answers = ANSWERS, photo, onStep }: QuoteOptions = {},
): Promise<void> {
  const fillStep = [
    () => choose(page, 'Agencement sur mesure'),
    async () => {
      await page.getByLabel('Décrivez votre projet').fill(answers.description)
      await page.getByLabel('Commune du chantier').fill(answers.commune)
    },
    async () => {
      if (photo === undefined) return
      await page.getByLabel('Glissez vos photos ici').setInputFiles(photo)
      await expect(page.getByText('1 photo sur 5')).toBeVisible()
    },
    () => choose(page, /^2\s000 - 5\s000/),
    () => choose(page, 'Dans les 3 mois'),
    async () => {
      await page.getByLabel('Prénom et nom').fill(answers.name)
      await page.getByLabel('Téléphone *').fill(answers.phone)
      await page.getByLabel('Adresse email').fill(answers.email)
      await choose(page, 'Email')
    },
  ]
  for (const [index, fill] of fillStep.entries()) {
    await expectStep(page, index + 1)
    await onStep?.(index + 1)
    await fill()
    if (index + 1 < fillStep.length) await next(page)
  }
  await page.getByRole('button', { name: 'Vérifier ma demande' }).click()
  await expectStep(page, 7)
  await onStep?.(7)
}

/** The whole form, sent. Returns the reference of the request. */
export async function sendQuoteRequest(page: Page, options?: QuoteOptions): Promise<string> {
  await answerQuoteForm(page, options)
  await page.getByRole('checkbox', { name: /J'accepte/ }).check()
  await sendButton(page).click()
  return expectConfirmation(page)
}

export async function expectConfirmation(page: Page): Promise<string> {
  await expect(page.getByRole('heading', { name: 'Demande envoyée.' })).toBeVisible()
  const reference = page.getByText(/^DEV-\d{4}-\d{4}$/)
  await expect(reference).toBeVisible()
  return reference.innerText()
}

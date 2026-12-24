import { expect, test } from './fixtures'
import {
  ANSWERS,
  answerQuoteForm,
  choose,
  expectConfirmation,
  expectStep,
  next,
  sendButton,
} from './quote'
import { openInbox, startDemo } from './workspace'

test('a description too short is refused, in French', async ({ page }) => {
  const { showcaseUrl } = await startDemo(page)
  await page.goto(`${showcaseUrl}/devis`)
  await choose(page, 'Agencement sur mesure')
  await next(page)
  await expectStep(page, 2)

  const description = page.getByLabel('Décrivez votre projet')
  await description.fill('Un banc')
  await page.getByLabel('Commune du chantier').fill(ANSWERS.commune)
  await next(page)

  await expect(description).toHaveAccessibleDescription(
    /Décrivez votre projet en 20 caractères au moins\./,
  )
  await expect(description).toBeFocused()
  await expectStep(page, 2)
})

test('the answers survive a reload', async ({ page }) => {
  const { showcaseUrl } = await startDemo(page)
  await page.goto(`${showcaseUrl}/devis`)
  await answerQuoteForm(page, {
    onStep: async (step) => {
      if (step !== 4) return
      await page.reload()
      await expectStep(page, 4)
    },
  })

  // The recap holds what was typed before the reload.
  const recap = page.getByRole('main').getByRole('definition')
  await expect(recap.filter({ hasText: 'Agencement sur mesure' })).toBeVisible()
  await expect(recap.filter({ hasText: ANSWERS.description })).toBeVisible()
  await expect(recap.filter({ hasText: ANSWERS.commune })).toBeVisible()
})

test('a double click sends one request', async ({ page }) => {
  const { showcaseUrl } = await startDemo(page)
  await openInbox(page, 7)
  await page.goto(`${showcaseUrl}/devis`)
  await answerQuoteForm(page)
  await page.getByRole('checkbox', { name: /J'accepte/ }).check()
  await sendButton(page).dblclick()
  await expectConfirmation(page)

  await openInbox(page, 8)
})

test('a template site explains why it takes no request', async ({ page, showcaseUrl }) => {
  await page.goto(showcaseUrl('menuiserie-lambert', '/devis'))

  await expect(
    page.getByRole('heading', { name: 'Ce site est un modèle de démonstration' }),
  ).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Lancer ma démo' }).click()
  await expect(await opened).toHaveURL('/demo')
})

import { fileURLToPath } from 'node:url'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { ANSWERS, sendQuoteRequest } from './quote'
import { inboxItems, openInbox, openMenu } from './workspace'

const PHOTO = fileURLToPath(new URL('../apps/api/seed/photos/dressing.jpg', import.meta.url))

/** Clicks a link and returns the tab it opens. */
async function openTab(link: Locator): Promise<Page> {
  const opened = link.page().waitForEvent('popup')
  await link.click()
  return opened
}

test('a visitor tries both sides of a demo, then ends it', async ({ page: home, isMobile }) => {
  const page = await test.step('launch the demo from the home page', async () => {
    await home.goto('/')
    await home.getByRole('button', { name: 'Lancer la démo' }).first().click()
    await expect(home.getByText('Votre démo est prête')).toBeVisible()
    const page = await openTab(home.getByRole('link', { name: "Ouvrir l'espace pro" }))
    // The password is shown once: it must still be there to read.
    await expect(home.getByText('Mot de passe')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: /^Bonjour/ })).toBeVisible()
    await openInbox(page, 7)
    return page
  })

  const showcase = await test.step('open the showcase', async () => {
    if (isMobile) {
      await openMenu(page)
      return openTab(page.getByRole('link', { name: 'Voir mon site' }).filter({ visible: true }))
    }
    return openTab(page.getByRole('link', { name: 'Vitrine Lambert' }))
  })
  await expect(showcase).toHaveURL(/\/\/menuiserie-lambert--[a-z2-7]{6}\.localhost/)
  const showcaseHome = showcase.url()

  const reference = await test.step('ask for a quote', async () => {
    await showcase
      .getByRole('main')
      .getByRole('link', { name: 'Demander un devis' })
      .first()
      .click()
    return sendQuoteRequest(showcase, { photo: isMobile ? undefined : PHOTO })
  })

  await test.step('triage the request in the workspace', async () => {
    const workspace = await openTab(showcase.getByRole('link', { name: "Ouvrir l'espace pro" }))
    await expect(workspace.getByRole('heading', { level: 1, name: /^Bonjour/ })).toBeVisible()
    await openInbox(page, 8)
    const newest = inboxItems(page).filter({ visible: true }).first()
    await expect(newest).toContainText(ANSWERS.name)
    await expect(newest).toContainText(reference)
    await expect(newest).toContainText('Non lue')

    await newest.getByRole('link').click()
    await expect(page.getByRole('heading', { level: 1, name: ANSWERS.name })).toBeVisible()
    await expect(page.getByRole('img', { name: /jointe à la demande/ })).toHaveCount(
      isMobile ? 0 : 1,
    )
    await page.getByRole('button', { name: 'En cours' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Statut actuel' })).toContainText(
      'En cours',
    )
  })

  await test.step('read the two mails, with the personal data masked', async () => {
    if (isMobile) {
      await openMenu(page)
      await page.getByRole('link', { name: 'Boîte mail démo' }).filter({ visible: true }).click()
    } else {
      await page
        .getByRole('region', { name: 'Votre démo' })
        .getByRole('link', { name: 'Boîte mail' })
        .click()
    }
    const mails = page.getByRole('navigation', { name: 'Emails reçus' }).getByRole('link')
    await expect(mails).toHaveCount(2)
    const body = page.frameLocator('iframe[title="Contenu de l\'email"]').locator('body')
    const typed = Object.entries(ANSWERS).filter(([field]) => field !== 'description')

    // The acknowledgement repeats nothing the visitor typed.
    await mails.filter({ hasText: 'Votre demande de devis' }).click()
    await expect(body).toContainText('a bien été transmise à Menuiserie Lambert')
    for (const [, value] of typed) await expect(body).not.toContainText(value)

    // The notification holds it, masked.
    await mails.filter({ hasText: 'Nouvelle demande de devis' }).click()
    await expect(body).toContainText('O••••• V•••••')
    await expect(body).toContainText('o•••••@e•••.com')
    await expect(body).toContainText('06 •• •• •• 34')
    for (const [, value] of typed) await expect(page.locator('main')).not.toContainText(value)
    for (const [, value] of typed) await expect(body).not.toContainText(value)
  })

  await test.step('end the demo', async () => {
    await page.getByRole('button', { name: 'Terminer la démo' }).click()
    await page.getByRole('button', { name: 'Tout effacer' }).click()
    await expect(page).toHaveURL('/demo/terminee')
    await expect(page.getByRole('heading', { name: 'Votre démo est terminée.' })).toBeVisible()
    const response = await page.goto(showcaseHome)
    expect(response?.status()).toBe(404)
  })
})

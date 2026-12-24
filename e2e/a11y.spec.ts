import type { Page } from '@playwright/test'
import axe, { type AxeResults } from 'axe-core'
import { expect, test } from './fixtures'
import { sendQuoteRequest } from './quote'
import { inboxItems, openInbox, startDemo } from './workspace'

/** No serious or critical violation. axe-core itself: ADR 0003 does not list its wrappers. */
async function expectAccessible(page: Page, name: string): Promise<void> {
  // After a navigation in the app, Next adds the title a moment after the page.
  await expect(page).toHaveTitle(/./)
  // A text still fading in has less contrast than the page will have.
  await page.evaluate(
    'Promise.all(document.getAnimations().map(({ finished }) => finished)).then(() => undefined)',
  )
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate<AxeResults>('axe.run()')
  const blocking = violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) }))
  expect.soft(blocking, name).toEqual([])
}

const PUBLIC_PAGES = [
  { name: 'product home', path: '/' },
  { name: 'login page', path: '/app/connexion' },
]
for (const { name, path } of PUBLIC_PAGES) {
  test(`${name} is accessible`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page, name)
  })
}

for (const path of ['/', '/services', '/realisations', '/zone']) {
  test(`showcase page ${path} is accessible`, async ({ page, showcaseUrl }) => {
    await page.goto(showcaseUrl('menuiserie-lambert', path))
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page, path)
  })
}

test('the quote form and the mailbox are accessible', async ({ page }) => {
  const { showcaseUrl } = await startDemo(page)
  await page.goto(`${showcaseUrl}/devis`)
  await sendQuoteRequest(page, {
    onStep: (step) => expectAccessible(page, `quote step ${String(step)}`),
  })
  await expectAccessible(page, 'confirmation')

  await page.goto('/app/boite-mail')
  await expect(page.getByTitle("Contenu de l'email")).toBeVisible()
  await expectAccessible(page, 'mailbox')
})

test('the workspace is accessible', async ({ page }) => {
  await startDemo(page)
  for (const { path, title } of [
    { path: '/app', title: /^Bonjour/ },
    { path: '/app/mon-site', title: 'Mon site' },
    { path: '/app/realisations', title: 'Réalisations' },
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expectAccessible(page, path)
  }

  await openInbox(page, 7)
  await expectAccessible(page, 'inbox')
  await inboxItems(page).filter({ visible: true }).first().getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Coordonnées' })).toBeVisible()
  await expectAccessible(page, 'request')
})

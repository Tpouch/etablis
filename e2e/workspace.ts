import { expect, type Locator, type Page } from '@playwright/test'

type DemoSite = { slug: string; showcaseUrl: string }

/**
 * A demo started the way the button does, for the journeys that are not about the button. Returns
 * the visitor's copy of Menuiserie Lambert, their active business.
 */
export async function startDemo(page: Page): Promise<DemoSite> {
  // On the product, so that the request carries its origin and its answer sets the cookie.
  await page.goto('/demo')
  const origin = new URL(page.url()).origin
  const created = await page.request.post('/api/demo/instances', { headers: { origin } })
  expect(created.status()).toBe(201)
  const session = await page.request.get('/api/demo/session')
  const { organizations } = (await session.json()) as { organizations: DemoSite[] }
  const lambert = organizations.find(({ slug }) => slug.startsWith('menuiserie-lambert--'))
  if (lambert === undefined) throw new Error('The demo has no copy of Menuiserie Lambert')
  return lambert
}

/** The requests of the inbox, as rows on a wide screen and as cards on a phone. */
export function inboxItems(page: Page): Locator {
  return page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: /DEV-\d{4}-\d{4}/ })
}

export async function openInbox(page: Page, count: number): Promise<void> {
  await page.goto('/app/demandes')
  await expect(page.getByText(`${String(count)} demandes, les plus récentes d'abord`)).toBeVisible()
  await expect(inboxItems(page).filter({ visible: true })).toHaveCount(count)
}

/** On a phone, the menu of the active business holds what a wide screen has in its demo bar. */
export async function openMenu(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Menu / }).click()
}

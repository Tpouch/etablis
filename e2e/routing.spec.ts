import { expect, test } from './fixtures'

test('a showcase host shows its business and stays out of search engines', async ({
  page,
  showcaseUrl,
}) => {
  const response = await page.goto(showcaseUrl('menuiserie-lambert'))

  expect(response?.status()).toBe(200)
  expect(response?.headers()['x-robots-tag']).toContain('noindex')
  await expect(page.getByRole('main').getByText('Lambert', { exact: true })).toBeVisible()
  await expect(page.getByText('Site de démonstration, entreprise fictive')).toBeVisible()
})

test('the product and the showcase sites have their icons', async ({ page, showcaseUrl }) => {
  for (const url of ['/', showcaseUrl('menuiserie-lambert')]) {
    await page.goto(url)
    for (const rel of ['icon', 'apple-touch-icon']) {
      const href = await page.locator(`link[rel="${rel}"]`).getAttribute('href')
      const icon = await page.request.get(new URL(href ?? '', page.url()).href)
      expect(icon.status(), `${rel} of ${url}`).toBe(200)
      expect(icon.headers()['content-type']).toContain('image/')
    }
  }
})

test('a page that a showcase does not have shows its 404', async ({ page, showcaseUrl }) => {
  const response = await page.goto(showcaseUrl('menuiserie-lambert', '/tarifs'))

  expect(response?.status()).toBe(404)
  await expect(
    page.getByRole('heading', { name: 'Cette page a quitté le chantier.' }),
  ).toBeVisible()
})

test('a host without a business shows the 404 of the product', async ({ page, showcaseUrl }) => {
  const response = await page.goto(showcaseUrl('inconnu'))

  expect(response?.status()).toBe(404)
  expect(response?.headers()['x-robots-tag']).toContain('noindex')
  await expect(page.getByRole('heading', { name: 'Rien à cette adresse.' })).toBeVisible()
})

test('the workshop is a teapot', async ({ page }) => {
  const response = await page.goto('/cafe')

  expect(response?.status()).toBe(418)
  await expect(page.getByRole('heading', { name: 'Je suis une théière.' })).toBeVisible()
  await page.getByRole('link', { name: "Retourner à l'établi" }).click()
  await expect(page).toHaveURL('/')
})

test('the hidden link of the footer leads to the teapot', async ({ page }) => {
  await page.goto('/')
  const bait = page.getByRole('contentinfo').locator('a[hidden]')
  await expect(bait).toBeHidden()

  const response = await page.goto((await bait.getAttribute('href')) ?? '')

  expect(response?.status()).toBe(418)
  await expect(page).toHaveURL('/cafe')
})

test('a scraper gets the teapot, a search engine gets the page', async ({ page, showcaseUrl }) => {
  for (const url of ['/', showcaseUrl('menuiserie-lambert')]) {
    const visit = (name: string) =>
      page.request.get(url, { headers: { 'user-agent': `Mozilla/5.0 (compatible; ${name})` } })
    const scraper = await visit('GPTBot/1.2')
    expect(scraper.status()).toBe(418)
    expect(await scraper.text()).toContain('Je suis une théière.')
    expect((await visit('Googlebot/2.1')).status()).toBe(200)
  }
})

test('the root host does not expose the internal showcase routes', async ({ page }) => {
  const response = await page.goto('/sites/menuiserie-lambert')

  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Rien à cette adresse.' })).toBeVisible()
})

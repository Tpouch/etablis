import { expect, test } from './fixtures'
import { ANSWERS, sendQuoteRequest } from './quote'
import { inboxItems, openInbox, startDemo } from './workspace'

test('a demo never shows the requests of another one', async ({ page, newVisitor }) => {
  const otherPage = await (await newVisitor()).newPage()
  await startDemo(page)
  const { showcaseUrl } = await startDemo(otherPage)

  await otherPage.goto(`${showcaseUrl}/devis`)
  await sendQuoteRequest(otherPage)
  await openInbox(otherPage, 8)
  await inboxItems(otherPage).filter({ visible: true }).first().getByRole('link').click()
  await expect(otherPage.getByRole('heading', { level: 1, name: ANSWERS.name })).toBeVisible()

  await test.step('neither by the address of the request', async () => {
    await page.goto(otherPage.url())
    await expect(page.getByRole('heading', { name: 'Demande introuvable' })).toBeVisible()
    await expect(page.getByText(ANSWERS.name)).toHaveCount(0)
  })

  await test.step('nor in the inbox', async () => {
    await openInbox(page, 7)
    await expect(page.getByText(ANSWERS.name)).toHaveCount(0)
  })
})

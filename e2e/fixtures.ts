import { type BrowserContext, test as base } from '@playwright/test'

export { expect } from '@playwright/test'

let visitors = 0

/**
 * An address of its own for each visitor, sent the way a proxy would: the API trusts the web
 * server as a hop, so its limits (three demos an hour...) count each visitor apart, as in
 * production. 198.18.0.0/15 is reserved for tests, and a worker's index is never used twice.
 */
function visitorAddress(workerIndex: number): string {
  visitors += 1
  return `198.18.${String(workerIndex)}.${String(visitors)}`
}

/** Records what must never happen on any page: an uncaught error, or a CSP violation. */
function watch(context: BrowserContext, problems: string[]): void {
  context.on('weberror', (error) => {
    problems.push(`${error.page()?.url() ?? ''}: ${error.error().message}`)
  })
  context.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      problems.push(`${message.page()?.url() ?? ''}: ${message.text()}`)
    }
  })
}

type Fixtures = {
  /** The address of a page of a showcase site, on its own host. */
  showcaseUrl: (slug: string, path?: string) => string
  /** A browser context for one more visitor. `context` and `page` belong to the first one. */
  newVisitor: () => Promise<BrowserContext>
}

export const test = base.extend<Fixtures>({
  showcaseUrl: async ({ baseURL }, use) => {
    await use((slug, path = '/') => {
      const url = new URL(path, baseURL)
      url.hostname = `${slug}.${url.hostname}`
      return url.href
    })
  },
  newVisitor: async ({ browser, baseURL }, use, { workerIndex }) => {
    const contexts: BrowserContext[] = []
    const problems: string[] = []
    await use(async () => {
      const context = await browser.newContext({
        extraHTTPHeaders: { 'x-forwarded-for': visitorAddress(workerIndex) },
      })
      watch(context, problems)
      contexts.push(context)
      return context
    })
    for (const context of contexts) {
      // Takes the demo's files and mails away, Mailpit being shared. Without a demo, a 401.
      await context.request.post('/api/demo/end', { headers: { origin: baseURL ?? '' } })
      await context.close()
    }
    base.expect(problems, 'uncaught errors and CSP violations').toEqual([])
  },
  context: async ({ newVisitor }, use) => {
    await use(await newVisitor())
  },
})

import type { RevalidateBody } from '@etabli/shared/revalidate'
import type { Revalidator } from '../deps'

const TIMEOUT_MS = 5000

/**
 * Asks the web app to drop its cached pages for the given tags. Throws when the web app cannot be
 * reached or answers anything but 2xx, so a caller that needs the pages gone (the demo purge) fails
 * and is retried.
 */
export class HttpRevalidator implements Revalidator {
  constructor(
    private readonly webUrl: string,
    private readonly secret: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async revalidate(tags: string[]): Promise<void> {
    if (tags.length === 0) return
    const body: RevalidateBody = { tags }
    let response: Response
    try {
      response = await this.fetchFn(`${this.webUrl}/internal/revalidate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': this.secret },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (error) {
      throw new Error('Cache revalidation failed', { cause: error })
    }
    if (!response.ok) {
      throw new Error(`Cache revalidation failed with status ${String(response.status)}`)
    }
  }
}

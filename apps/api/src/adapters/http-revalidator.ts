import type { RevalidateBody } from '@etabli/shared/revalidate'
import type { Revalidator } from '../deps'

/** The subset of a pino (Fastify) logger this adapter needs. */
export interface WarnLogger {
  warn(details: object, message: string): void
}

const TIMEOUT_MS = 5000

/**
 * Asks the web app to drop its cached pages for the given tags. A failure only
 * delays the refresh of a showcase page, so it is logged and never thrown.
 */
export class HttpRevalidator implements Revalidator {
  constructor(
    private readonly webUrl: string,
    private readonly secret: string,
    private readonly logger: WarnLogger = console,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async revalidate(tags: string[]): Promise<void> {
    if (tags.length === 0) return
    const body: RevalidateBody = { tags }
    try {
      const response = await this.fetchFn(`${this.webUrl}/internal/revalidate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-revalidate-secret': this.secret },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!response.ok) {
        this.logger.warn({ tags, status: response.status }, 'Cache revalidation failed')
      }
    } catch (error) {
      this.logger.warn({ tags, err: error }, 'Cache revalidation failed')
    }
  }
}

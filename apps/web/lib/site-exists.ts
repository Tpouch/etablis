import { apiInternalUrl } from './api-internal-url'

const FOUND_TTL_MS = 60_000
const MISSING_TTL_MS = 10_000
const MAX_ENTRIES = 1000

// slug -> { exists, expiresAt }. A Map keeps insertion order, so its first key is the oldest.
const cache = new Map<string, { exists: boolean; expiresAt: number }>()

/**
 * Whether a showcase site exists, for `proxy.ts` to answer 404 to an unknown host before any page
 * renders (a rendered 404 would only reach the browser as Next's bare error shell). Remembered
 * in memory, in a bounded map, so random hosts cost one HEAD request each and no disk.
 *
 * When the API fails, the site is assumed to exist and nothing is remembered: the page then
 * renders and reports the failure itself.
 *
 * `forwardedFor` is the visitor's `X-Forwarded-For`, relayed so that the API's per-IP rate limit
 * counts the visitor, not the web server.
 */
export async function siteExists(slug: string, forwardedFor: string | null): Promise<boolean> {
  const now = Date.now()
  const known = cache.get(slug)
  if (known !== undefined && known.expiresAt > now) return known.exists

  let status: number
  try {
    const url = `${apiInternalUrl()}/api/public/sites/${encodeURIComponent(slug)}`
    const headers = forwardedFor === null ? undefined : { 'x-forwarded-for': forwardedFor }
    status = (await fetch(url, { method: 'HEAD', cache: 'no-store', headers })).status
  } catch {
    return true
  }
  if (status !== 200 && status !== 404) return true

  const exists = status === 200
  cache.delete(slug)
  cache.set(slug, { exists, expiresAt: now + (exists ? FOUND_TTL_MS : MISSING_TTL_MS) })
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return exists
}

/** Forgets every slug. For tests. */
export function clearSiteExistsCache(): void {
  cache.clear()
}

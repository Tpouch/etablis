import { apiInternalUrl } from './api-internal-url'

const FOUND_TTL_MS = 60_000
const MISSING_TTL_MS = 10_000
const UNREACHABLE_TTL_MS = 5_000
const MAX_ENTRIES = 1000
/** When the API gives no usable `Retry-After`. */
const DEFAULT_RETRY_AFTER_SECONDS = 60

export type SiteLookup =
  | { kind: 'found' }
  | { kind: 'missing' }
  /** The API refused to say, for now: answer 503 rather than render a page that cannot load. */
  | { kind: 'unavailable'; retryAfterSeconds: number }

type Known = Exclude<SiteLookup, { kind: 'unavailable' }>

// slug -> { lookup, expiresAt }. A Map keeps insertion order, so its first key is the oldest.
const cache = new Map<string, { lookup: Known; expiresAt: number }>()

/**
 * Whether a showcase site exists, for `proxy.ts` to answer before any page renders (a rendered 404
 * would only reach the browser as Next's bare error shell). Remembered in memory, in a bounded map,
 * so random hosts cost one HEAD request each and no disk.
 *
 * When the API answers neither 200 nor 404, the site is `unavailable` and nothing is remembered. A
 * 429 means this visitor asked about too many hosts the cache did not know: refusing them, rather
 * than rendering a page each, keeps host enumeration throttled per visitor. A 5xx is the API's own
 * word that it cannot answer now, so it is passed on the same way. When the API cannot be reached
 * at all, as during a restart, the site is assumed `found` for a few seconds: the page may still
 * render from Next's data cache, and reports the failure itself otherwise.
 *
 * `forwardedFor` is the visitor's `X-Forwarded-For`, relayed so that the API's per-IP rate limit
 * counts the visitor, not the web server.
 */
export async function lookUpSite(slug: string, forwardedFor: string | null): Promise<SiteLookup> {
  const now = Date.now()
  const known = cache.get(slug)
  if (known !== undefined && known.expiresAt > now) return known.lookup

  let response: Response
  try {
    const url = `${apiInternalUrl()}/api/public/sites/${encodeURIComponent(slug)}`
    const headers = forwardedFor === null ? undefined : { 'x-forwarded-for': forwardedFor }
    response = await fetch(url, { method: 'HEAD', cache: 'no-store', headers })
  } catch {
    return remember(slug, { kind: 'found' }, now + UNREACHABLE_TTL_MS)
  }
  switch (response.status) {
    case 200:
      return remember(slug, { kind: 'found' }, now + FOUND_TTL_MS)
    case 404:
      return remember(slug, { kind: 'missing' }, now + MISSING_TTL_MS)
    default:
      return { kind: 'unavailable', retryAfterSeconds: retryAfter(response.headers) }
  }
}

function remember(slug: string, lookup: Known, expiresAt: number): Known {
  cache.delete(slug)
  cache.set(slug, { lookup, expiresAt })
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return lookup
}

/** The API's `Retry-After` in seconds (the rate limiter sends a number), or a minute. */
function retryAfter(headers: Headers): number {
  const value = headers.get('retry-after') ?? ''
  return /^\d+$/.test(value) ? Number(value) : DEFAULT_RETRY_AFTER_SECONDS
}

/** Forgets every slug. For tests. */
export function clearSiteLookupCache(): void {
  cache.clear()
}

export type ShowcaseHost =
  { kind: 'root' } | { kind: 'showcase'; slug: string } | { kind: 'invalid' }

/** One DNS label: lowercase letters, digits and inner hyphens, 1 to 63 characters. */
const SLUG_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/** Lowercases a host and strips its port and trailing dot. */
function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
}

/**
 * Tells whether a `Host` header targets the product (root), a showcase site, or nothing we serve.
 * A showcase host is exactly one slug label in front of the root domain.
 */
export function parseShowcaseHost(host: string, rootDomain: string): ShowcaseHost {
  const hostname = normalizeHost(host)
  const root = normalizeHost(rootDomain)
  if (root === '') {
    // A missing ROOT_DOMAIN is a configuration error: with an empty root, any host would match.
    throw new Error('parseShowcaseHost needs a root domain')
  }

  if (hostname === root || hostname === `www.${root}`) {
    return { kind: 'root' }
  }

  const suffix = `.${root}`
  if (!hostname.endsWith(suffix)) {
    return { kind: 'invalid' }
  }

  const slug = hostname.slice(0, -suffix.length)
  return SLUG_LABEL.test(slug) ? { kind: 'showcase', slug } : { kind: 'invalid' }
}

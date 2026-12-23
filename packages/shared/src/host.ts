import { parseDemoSlug, slugSchema } from './slug'

export type ShowcaseHost =
  { kind: 'root' } | { kind: 'showcase'; slug: string } | { kind: 'invalid' }

/** A business's slug, or the slug of its copy in a demo instance. Reserved subdomains are neither. */
function isShowcaseSlug(label: string): boolean {
  return slugSchema.safeParse(label).success || parseDemoSlug(label) !== null
}

/** Lowercases a host and strips its port and trailing dot. */
function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
}

/**
 * Tells whether a `Host` header targets the product (root), a showcase site, or nothing we serve.
 * A showcase host is exactly one slug label in front of the root domain. `www` is the root; the
 * other reserved subdomains (`api`, `app`...) are invalid.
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
  return isShowcaseSlug(slug) ? { kind: 'showcase', slug } : { kind: 'invalid' }
}

/**
 * The public URL of a showcase site: `<slug>.<rootDomain>`, with the scheme and port of the web
 * origin, and no trailing slash.
 */
export function showcaseUrl(slug: string, publicOrigin: string, rootDomain: string): string {
  const url = new URL(publicOrigin)
  url.hostname = `${slug}.${rootDomain}`
  return url.origin
}

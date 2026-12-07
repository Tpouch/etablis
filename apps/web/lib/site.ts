import { type SiteView, siteViewSchema } from '@etabli/shared/site'

import { apiGet } from './api'

/** The cache tag of a showcase site's data: the API revalidates it after any change. */
export function siteTag(slug: string): string {
  return `site:${slug}`
}

/**
 * The public view of a showcase site, or `null` when no site has this slug. Cached for an hour,
 * and dropped at once when the API revalidates its tag.
 */
export function getSite(slug: string): Promise<SiteView | null> {
  return apiGet(`/api/public/sites/${encodeURIComponent(slug)}`, siteViewSchema, {
    next: { tags: [siteTag(slug)], revalidate: 3600 },
  })
}

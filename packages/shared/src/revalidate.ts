import { z } from 'zod'

/**
 * On-demand revalidation: the API posts this body to the web app's `/internal/revalidate`, which
 * drops the cached pages of each tag. Server to server only; the browser never posts it.
 */
export const revalidateBodySchema = z.object({
  tags: z.array(z.string().min(1).max(256)).min(1).max(100),
})
export type RevalidateBody = z.infer<typeof revalidateBodySchema>

/** The cache tag of a showcase site's data, `site:<slug>`: the web app tags it, the API drops it. */
export function siteTag(slug: string): string {
  return `site:${slug}`
}

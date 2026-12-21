import { showcaseUrl as buildShowcaseUrl } from '@etabli/shared/host'

import { publicOrigin } from './public-origin'

/**
 * The public URL of a business's showcase site. `PUBLIC_ORIGIN` and `ROOT_DOMAIN` are only set
 * when the server runs, so a page that calls this must render at request time.
 */
export function showcaseUrl(slug: string): string {
  return buildShowcaseUrl(slug, publicOrigin(), process.env.ROOT_DOMAIN ?? 'localhost')
}

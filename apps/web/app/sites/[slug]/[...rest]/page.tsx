import ShowcaseNotFound from '../not-found'

export { metadata } from '../not-found'

/**
 * Any other path of a showcase site, which `proxy.ts` rewrites here with a 404 status: the
 * visitor stays inside the site, its header and footer. It renders the 404 instead of calling
 * `notFound()`, which Next would only send as its bare error shell.
 */
export default function UnknownShowcasePage() {
  return <ShowcaseNotFound />
}

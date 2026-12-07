import type { Metadata } from 'next'
import { connection } from 'next/server'

import { ProductNotFound } from '../../../components/ui/product-not-found'
import { publicOrigin } from '../../../lib/public-origin'

export const metadata: Metadata = { title: 'Page introuvable | Établi' }

/**
 * `/sites/_introuvable`: a showcase host whose site does not exist (an ended demo, a mistyped
 * address), where `proxy.ts` rewrites every page with a 404 status. The leading underscore keeps
 * it apart from any slug. Rendered on request, as PUBLIC_ORIGIN is only known then: its links are
 * absolute and leave that host for the product.
 */
export default async function UnknownSitePage() {
  await connection()
  return <ProductNotFound home={publicOrigin()} />
}

import type { Metadata } from 'next'

import { ProductNotFound } from '../components/ui/product-not-found'

export const metadata: Metadata = { title: 'Page introuvable | Établi' }

/**
 * An unknown path of the product. Prerendered at build time, when PUBLIC_ORIGIN is not known yet,
 * so its links stay relative: it is only served on the product host.
 */
export default function NotFound() {
  return <ProductNotFound home="/" />
}

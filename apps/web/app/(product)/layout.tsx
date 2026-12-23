import type { Metadata } from 'next'

import { NavIsland } from '../../components/product/nav-island'
import { ProductFooter } from '../../components/product/product-footer'

export const metadata: Metadata = {
  title: { default: 'Établi, le site qui ramène des chantiers', template: '%s | Établi' },
  description:
    'Établi donne à chaque artisan un site vitrine, un formulaire de demande de devis guidé et un ' +
    'espace pour suivre ses demandes. Un projet de démonstration de DevGoblin.',
}

/** The frame of the product pages: header, content and footer. */
export default function ProductLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenu"
        className="sr-only bg-inverse px-4 py-3 text-label-m text-text-inverse focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10"
      >
        Aller au contenu
      </a>
      <NavIsland />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <ProductFooter />
    </div>
  )
}

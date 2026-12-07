import { ACCENT_HEX } from '@etabli/shared/accent'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { CSSProperties } from 'react'

import { SiteFooter } from '../../../components/site/site-footer'
import { SiteHeader } from '../../../components/site/site-header'
import { DemoBanner } from '../../../components/ui/demo-banner'
import { publicOrigin } from '../../../lib/public-origin'
import { getSite } from '../../../lib/site'

// Rendered on every request, so no page is kept in the route cache. The site view itself stays in
// the data cache under its `site:<slug>` tag (lib/site.ts), until the API revalidates it.
export const revalidate = 0

// Each showcase business is fictional: never indexed, whatever the page or its outcome.
const robots: Metadata['robots'] = { index: false, follow: false }

export async function generateMetadata({
  params,
}: LayoutProps<'/sites/[slug]'>): Promise<Metadata> {
  const site = await getSite((await params).slug)
  if (site === null) return { robots }
  const { name } = site.organization
  return {
    title: { default: name, template: `%s | ${name}` },
    description: site.settings.tagline,
    robots,
  }
}

/** The frame of every showcase page: demo banner, header in the business accent, footer. */
export default async function ShowcaseLayout({ children, params }: LayoutProps<'/sites/[slug]'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()

  const brand: CSSProperties & { '--brand': string } = {
    '--brand': ACCENT_HEX[site.settings.accent],
  }
  const productHref = publicOrigin()

  return (
    <div style={brand} className="flex min-h-dvh flex-col">
      {/* First in the page, before the demo banner and its link. */}
      <a
        href="#contenu"
        className="sr-only bg-inverse px-4 py-3 text-label-m text-text-inverse focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10"
      >
        Aller au contenu
      </a>
      <DemoBanner productHref={productHref} />
      <SiteHeader name={site.organization.name} logoUrl={site.settings.logoUrl} />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter site={site} productHref={productHref} />
    </div>
  )
}

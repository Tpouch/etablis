import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { FinalCta } from '../../../../components/site/final-cta'
import { PageHeading } from '../../../../components/site/page-heading'
import { ServiceList } from '../../../../components/site/service-list'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: 'Services' }

export default async function ServicesPage({ params }: PageProps<'/sites/[slug]/services'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()

  return (
    <>
      <PageHeading
        current="Services"
        title="De la première visite à la fin du chantier, tout est fait chez nous."
        lead={site.settings.description}
      />
      <div className="px-5 pt-14 lg:px-10 lg:pt-24">
        {site.services.length > 0 ? (
          <ServiceList services={site.services} />
        ) : (
          <p className="text-body-l text-text-secondary">
            Les prestations seront bientôt présentées ici.
          </p>
        )}
      </div>
      <FinalCta />
    </>
  )
}

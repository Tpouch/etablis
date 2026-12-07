import { NBSP } from '@etabli/shared/labels'
import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { FinalCta } from '../../../../components/site/final-cta'
import { PageHeading } from '../../../../components/site/page-heading'
import { ServiceArea, serviceRadiusKm } from '../../../../components/site/service-area'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: "Zone d'intervention" }

export default async function ZonePage({ params }: PageProps<'/sites/[slug]/zone'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()
  const { city } = site.organization
  const radius = serviceRadiusKm(site.settings.serviceArea)

  return (
    <>
      <PageHeading
        current="Zone d'intervention"
        title={
          radius === null ? `${city} et alentours.` : `${city} et ${String(radius)} km autour.`
        }
        lead="Nous nous déplaçons gratuitement pour la visite et le devis dans toutes ces communes."
      />
      <div className="grid gap-12 px-5 pt-14 lg:grid-cols-3 lg:gap-6 lg:px-10 lg:pt-24">
        <ServiceArea area={site.settings.serviceArea} />
        <section aria-labelledby="plus-loin" className="flex flex-col gap-4">
          <h2 id="plus-loin" className="text-heading-l">
            Plus loin{NBSP}?
          </h2>
          <p className="text-body-m text-text-secondary lg:text-body-l">
            Nous étudions chaque projet. Indiquez votre commune dans la demande de devis, nous vous
            répondons sous 48{NBSP}h.
          </p>
          <Link
            href="/devis"
            className="inline-flex w-fit items-center gap-2 text-label-m text-brand-strong underline-offset-4 hover:underline"
          >
            Demander un devis
            <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </section>
      </div>
      <FinalCta />
    </>
  )
}

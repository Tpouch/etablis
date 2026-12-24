import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { QuoteForm } from '../../../../components/quote-form/quote-form'
import { Button } from '../../../../components/ui/button'
import { NewTabLink } from '../../../../components/ui/new-tab-link'
import { publicOrigin } from '../../../../lib/public-origin'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: 'Demander un devis' }

/** Stands in for the form on a template site, which takes no request. */
function TemplateNotice() {
  return (
    <div className="flex max-w-200 flex-col gap-6">
      <h1 className="text-display-m">Ce site est un modèle de démonstration</h1>
      <p className="text-body-m text-text-secondary lg:text-body-l">
        Pour essayer le formulaire et recevoir la demande dans l'espace pro, lancez votre propre
        démo.
      </p>
      <Button asChild variant="brand" icon={ArrowUpRight} className="w-fit">
        <NewTabLink href={`${publicOrigin()}/demo`}>Lancer ma démo</NewTabLink>
      </Button>
    </div>
  )
}

export default async function QuotePage({ params }: PageProps<'/sites/[slug]/devis'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()

  return (
    <div className="px-4 pt-6 pb-20 lg:px-10 lg:pt-16 lg:pb-32">
      {site.acceptsRequests ? <QuoteForm site={site} /> : <TemplateNotice />}
    </div>
  )
}

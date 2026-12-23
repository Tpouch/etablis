import { ArrowUpRight, Trash2 } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { BOOKING_URL } from '../../../../components/product/links'
import { Button } from '../../../../components/ui/button'

export const metadata: Metadata = {
  title: 'Démo terminée',
  // Only makes sense at the end of a demo.
  robots: { index: false },
}

export default function DemoEndedPage() {
  return (
    <div className="px-4 py-16 lg:py-32">
      <div className="mx-auto flex max-w-180 flex-col items-center gap-6 border border-border-subtle bg-elevated px-7 py-12 text-center lg:px-14 lg:py-18">
        <Trash2 size={28} strokeWidth={1.8} aria-hidden="true" className="text-brand" />
        <h1 className="text-display-m">Votre démo est terminée.</h1>
        <p className="text-body-m text-text-secondary">
          Demandes, notes, photos et emails de votre démo sont effacés. Merci d'avoir essayé Établi.
        </p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button asChild icon={ArrowUpRight}>
            <a href={BOOKING_URL}>Réserver un appel</a>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </div>
        <Link
          href="/sous-le-capot"
          className="flex min-h-11 items-center text-label-s text-brand underline-offset-4 hover:underline"
        >
          Voir comment c'est construit
        </Link>
      </div>
    </div>
  )
}

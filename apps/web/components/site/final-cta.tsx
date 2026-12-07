import { NBSP } from '@etabli/shared/labels'
import Link from 'next/link'

import { Button } from '../ui/button'

/** The closing call to action of the showcase pages: a full-width block in the business accent. */
export function FinalCta() {
  return (
    <section aria-labelledby="appel-devis" className="pt-20 lg:pt-35">
      <div className="flex flex-col gap-5 bg-brand px-5 py-14 text-on-brand lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:px-10 lg:py-24">
        <h2 id="appel-devis" className="max-w-205 text-display-l">
          Un projet{NBSP}? Décrivez-le en trois minutes.
        </h2>
        <div className="flex flex-col gap-5">
          <p className="text-body-m lg:text-body-l">
            Réponse sous 48{NBSP}h. Visite et devis gratuits.
          </p>
          <Button asChild variant="secondary" className="w-full lg:w-fit">
            <Link href="/devis">Demander un devis</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

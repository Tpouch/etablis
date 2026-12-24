import { NBSP } from '@etabli/shared/labels'
import { parseReference } from '@etabli/shared/reference'
import { ArrowUpRight, Calendar, Check, Eye, type LucideIcon, Mail, Phone } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Button } from '../../../../../components/ui/button'
import { NewTabLink } from '../../../../../components/ui/new-tab-link'
import { publicOrigin } from '../../../../../lib/public-origin'
import { getSite } from '../../../../../lib/site'

export const metadata: Metadata = { title: 'Demande envoyée' }

/** What follows the check mark, one after the other, by the delay given with it. */
const FOLLOW =
  'transition-[opacity,translate] duration-300 ease-out motion-safe:starting:translate-y-2 motion-safe:starting:opacity-0'

function isReference(value: string | string[] | undefined): value is string {
  if (typeof value !== 'string') return false
  try {
    parseReference(value)
    return true
  } catch {
    return false
  }
}

/**
 * The end of the quote form (Figma 21:2396). It knows the reference only: the visitor's name and
 * address stay out of the URL. Without a reference, there is nothing to confirm.
 */
export default async function QuoteConfirmationPage({
  params,
  searchParams,
}: PageProps<'/sites/[slug]/devis/confirmation'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()
  const { ref } = await searchParams
  if (!site.acceptsRequests || !isReference(ref)) redirect('/devis')
  const { name } = site.organization

  const nextSteps: { icon: LucideIcon; title: string; body: string }[] = [
    {
      icon: Mail,
      title: 'Accusé de réception',
      body: 'Une copie de votre demande arrive dans la boîte mail de la démo.',
    },
    {
      icon: Phone,
      title: 'Premier contact',
      body: `${name} vous contacte pour préciser le projet.`,
    },
    {
      icon: Calendar,
      title: 'Visite et métré',
      body: 'Rendez-vous chez vous, gratuit et sans engagement.',
    },
  ]

  return (
    <div className="px-4 pt-10 pb-16 lg:pt-24 lg:pb-32">
      <div className="mx-auto flex max-w-180 flex-col items-center gap-6 border border-border-subtle bg-elevated p-6 lg:gap-8 lg:p-14">
        <span className="flex size-22 items-center justify-center text-brand">
          {/* Drawn from left to right, as a hand would. */}
          <Check
            size={40}
            strokeWidth={1.8}
            aria-hidden="true"
            className="transition-[clip-path] duration-400 ease-out [clip-path:inset(0)] motion-safe:starting:[clip-path:inset(0_100%_0_0)]"
          />
        </span>
        <div className={`flex flex-col gap-3 text-center delay-200 ${FOLLOW}`}>
          <h1 className="text-display-l">Demande envoyée.</h1>
          <p className="text-body-m text-text-secondary lg:text-body-l">
            Merci. {name} a bien reçu votre projet et vous répond sous 48{NBSP}h ouvrées.
          </p>
        </div>
        <p
          className={`flex items-center gap-2 bg-sunken px-4 py-2 text-label-s text-text-secondary delay-260 ${FOLLOW}`}
        >
          Référence <span className="font-mono font-normal text-text">{ref}</span>
        </p>
        <ol className={`w-full bg-surface px-5 delay-320 ${FOLLOW}`}>
          {nextSteps.map(({ icon: Icon, title, body }) => (
            <li
              key={title}
              className="flex gap-4 border-t border-border-subtle py-4 first:border-t-0"
            >
              <span className="flex size-9 shrink-0 items-center justify-center text-brand">
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-heading-s">{title}</h2>
                <p className="text-body-s text-text-secondary">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <Button asChild variant="secondary" className="w-full lg:w-fit">
          <Link href="/">Retour à l'accueil</Link>
        </Button>
        <section
          aria-labelledby="suite-demo"
          className="flex w-full flex-col gap-3 bg-inverse p-5 text-text-inverse"
        >
          <h2 id="suite-demo" className="flex items-center gap-2 text-label-s">
            <Eye size={16} strokeWidth={1.8} aria-hidden="true" />
            Démo
          </h2>
          <p className="text-body-m">
            Passez de l'autre côté{NBSP}: votre demande vient d'arriver dans l'espace pro de {name}.
          </p>
          <Button
            asChild
            variant="brand"
            size="md"
            icon={ArrowUpRight}
            className="w-full focus-visible:outline-text-inverse lg:w-fit"
          >
            <NewTabLink href={`${publicOrigin()}/app`}>Ouvrir l'espace pro</NewTabLink>
          </Button>
        </section>
      </div>
    </div>
  )
}

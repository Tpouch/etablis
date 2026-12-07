import {
  ArrowRight,
  ArrowUpRight,
  Hammer,
  Image as ImageIcon,
  type LucideIcon,
  MapPin,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Button } from '../../../components/ui/button'

export const metadata: Metadata = { title: 'Page introuvable' }

const USEFUL_PAGES: { href: string; title: string; hint: string; icon: LucideIcon }[] = [
  { href: '/services', title: 'Services', hint: 'Ce que nous faisons', icon: Hammer },
  { href: '/realisations', title: 'Réalisations', hint: 'Nos chantiers récents', icon: ImageIcon },
  { href: '/zone', title: "Zone d'intervention", hint: 'Les communes desservies', icon: MapPin },
]

/** A page of a showcase site that does not exist (Figma 22:2735), inside the site's own frame. */
export default function ShowcaseNotFound() {
  return (
    <div className="flex flex-col gap-12 px-5 pt-14 pb-20 lg:flex-row lg:items-center lg:gap-20 lg:px-16 lg:pt-24 lg:pb-32">
      <div className="flex flex-1 flex-col gap-6">
        <h1 className="font-display text-[clamp(3rem,1.9rem+4.5vw,6rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
          Cette page a quitté le chantier.
        </h1>
        <p className="text-body-m text-text-secondary lg:text-body-l">
          Le lien est peut-être ancien, ou la page a été déplacée. Voici de quoi retrouver votre
          chemin.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="brand" icon={ArrowUpRight}>
            <Link href="/">Retour à l'accueil</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/devis">Demander un devis</Link>
          </Button>
        </div>
      </div>
      <nav
        aria-labelledby="pages-utiles"
        className="border border-border-subtle bg-elevated p-7 lg:w-115 lg:shrink-0"
      >
        <h2 id="pages-utiles" className="pb-1 text-label-s text-text-secondary">
          Pages utiles
        </h2>
        <ul>
          {USEFUL_PAGES.map(({ href, title, hint, icon: Icon }) => (
            <li key={href} className="border-t border-border-subtle">
              <Link href={href} className="group flex items-center gap-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center text-brand">
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-heading-s">{title}</span>
                  <span className="text-body-s text-text-secondary">{hint}</span>
                </span>
                <ArrowRight
                  size={18}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

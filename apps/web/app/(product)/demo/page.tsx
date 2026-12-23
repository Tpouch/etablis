import { TEMPLATE_SLUGS } from '@etabli/shared/demo'
import { NBSP } from '@etabli/shared/labels'
import { Clock, Lock, Mail, ShieldCheck } from 'lucide-react'
import type { Metadata } from 'next'

import { EXAMPLES } from '../../../components/product/examples'
import { LaunchDemo } from '../../../components/product/launch-demo'

export const metadata: Metadata = {
  title: 'Lancer une démo',
  description: `Votre copie privée d'Établi${NBSP}: deux entreprises fictives, leurs vitrines et leur espace pro, supprimées au plus tard après 3 jours.`,
}

const RULES = [
  {
    icon: Clock,
    title: 'Supprimée à la fin',
    text: `Quand vous cliquez sur «${NBSP}Terminer la démo${NBSP}» ou après votre départ, au plus tard après deux heures sans activité, et au bout de 3 jours maximum.`,
  },
  {
    icon: ShieldCheck,
    title: 'Pas de vraies données',
    text: "N'entrez pas d'informations personnelles réelles. Les champs nom, email et téléphone sont masqués dans la boîte mail de démo, comme les emails et téléphones écrits dans la description. Tout est supprimé avec votre instance.",
  },
  {
    icon: Mail,
    title: 'Emails visibles',
    text: 'Les notifications envoyées par votre instance arrivent dans une boîte mail de démo.',
  },
]

export default function DemoPage() {
  return (
    <div className="grid gap-8 px-5 py-12 lg:grid-cols-[560fr_656fr] lg:items-start lg:gap-x-24 lg:gap-y-8 lg:px-16 lg:py-24">
      <div className="flex flex-col gap-8">
        <h1 className="text-display-l">Votre propre instance, rien que pour vous.</h1>
        <p className="text-body-m text-text-secondary lg:text-body-l">
          En un clic, Établi crée une copie privée des données de démonstration. Explorez l'espace
          pro, envoyez des demandes depuis les vitrines{NBSP}: personne d'autre ne voit vos
          manipulations.
        </p>
      </div>

      <section
        aria-labelledby="contenu-demo"
        className="flex flex-col gap-6 border border-border-subtle bg-elevated p-5 lg:row-span-2 lg:p-10"
      >
        <div>
          <h2 id="contenu-demo" className="text-heading-m">
            Deux entreprises à gérer
          </h2>
          <p className="mt-1.5 text-body-s text-text-secondary">
            Leurs vitrines, leurs réalisations et des demandes de devis à traiter. Vous commencez
            par {EXAMPLES[TEMPLATE_SLUGS[0]].name}.
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {TEMPLATE_SLUGS.map((slug) => {
            const { name, trade, place } = EXAMPLES[slug]
            return (
              <li key={slug} className="border border-border-subtle p-5">
                <p className="text-heading-s">{name}</p>
                <p className="mt-1.5 text-body-s text-text-secondary">
                  {trade}, {place}
                </p>
              </li>
            )
          })}
        </ul>
        <div className="flex gap-3 border border-border-subtle bg-surface p-5">
          <Lock size={16} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p className="text-body-s text-text-secondary">
            Rien à saisir{NBSP}: un compte est généré pour votre instance et vous y êtes déjà
            connecté. Ses identifiants s'affichent une fois, pour y revenir plus tard.
          </p>
        </div>
        <LaunchDemo />
        <p className="text-center text-body-s text-text-secondary">
          Prête en quelques secondes, sans inscription
        </p>
      </section>

      <ul className="flex flex-col gap-5">
        {RULES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center">
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-label-m">{title}</h2>
              <p className="mt-0.5 text-body-s text-text-secondary">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

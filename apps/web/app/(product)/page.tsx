import { TEMPLATE_SLUGS } from '@etabli/shared/demo'
import { NBSP } from '@etabli/shared/labels'
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { DeviceFrame } from '../../components/product/device-frame'
import { EXAMPLES } from '../../components/product/examples'
import { LaunchDemo } from '../../components/product/launch-demo'
import { BOOKING_URL, DEVGOBLIN_URL } from '../../components/product/links'
import requestScreen from '../../components/product/screens/detail-demande.webp'
import quoteScreen from '../../components/product/screens/demande-de-devis.webp'
import dashboardScreen from '../../components/product/screens/tableau-de-bord.webp'
import mobileScreen from '../../components/product/screens/vitrine-lambert-mobile.webp'
import { Button } from '../../components/ui/button'
import { NewTabLink } from '../../components/ui/new-tab-link'
import { showcaseUrl } from '../../lib/showcase-url'

const STAGES = [
  {
    title: 'Un site vitrine prêt en une soirée',
    text: `Prestations, réalisations, zone d'intervention, coordonnées${NBSP}: vous remplissez, Établi met en page. Rapide et accessible, sans une ligne de code.`,
    screen: EXAMPLES['menuiserie-lambert'].screen,
    alt: `L'accueil du site de Menuiserie Lambert${NBSP}: son nom en grand sur une photo de l'atelier.`,
  },
  {
    title: 'Des demandes complètes du premier coup',
    text: `Type de travaux, description, photos, budget, délai${NBSP}: sept étapes courtes guident le client, avec la validation au fur et à mesure.`,
    screen: quoteScreen,
    alt: "Le formulaire de devis à l'étape 3 sur 7, qui propose d'ajouter des photos.",
  },
  {
    title: "Chaque demande suivie jusqu'au chantier",
    text: 'Statut, notes internes et historique sur une seule page. Rien ne se perd entre deux appels, même depuis le téléphone.',
    screen: requestScreen,
    alt: `Une demande dans l'espace pro${NBSP}: le projet et ses photos, le statut et les notes internes.`,
  },
]

const PROMISES = [
  {
    title: 'Pour les artisans et TPE',
    items: [
      'Un site rapide, pensé pour le référencement',
      'Un formulaire guidé, avec consentement RGPD',
      'Un espace pro simple, pensé pour le mobile',
      'Navigation au clavier, contrastes AA',
    ],
  },
  {
    title: 'Pour les startups',
    items: [
      'Architecture multi-tenant, isolée par organisation',
      'API Fastify documentée (OpenAPI)',
      "Tests unitaires et d'intégration",
      'CI GitHub Actions, images Docker',
    ],
  },
]

const FIGURES = [
  { value: '0', label: 'traceur tiers, aucun bandeau cookies' },
  { value: `3${NBSP}j`, label: "durée de vie maximale d'une démo" },
]

export default async function HomePage() {
  // The example links need PUBLIC_ORIGIN and ROOT_DOMAIN, which the image build does not know.
  await connection()

  return (
    <>
      <section className="flex flex-col gap-6 px-5 pt-10 lg:gap-10 lg:px-10 lg:pt-18">
        <h1 className="max-w-310 font-display text-[clamp(3.25rem,1.86rem+5.71vw,7rem)] leading-[0.98] font-extrabold tracking-[-0.055em]">
          Le site qui ramène des chantiers à votre atelier.
        </h1>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-140 text-body-m text-text-secondary lg:text-body-l">
            Établi génère le site vitrine de votre entreprise, guide vos clients jusqu'à une demande
            de devis complète, puis vous aide à suivre chaque demande jusqu'au chantier signé.
          </p>
          <div className="flex flex-col gap-3.5 lg:items-end">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
              <LaunchDemo />
              <Link
                href="/sous-le-capot"
                className="flex min-h-11 w-fit shrink-0 items-center text-label-m underline underline-offset-4 hover:no-underline lg:min-h-13"
              >
                Voir sous le capot
              </Link>
            </div>
            <p className="text-body-s text-text-secondary">
              Sans inscription. Votre instance de démo est supprimée quand vous terminez.
            </p>
          </div>
        </div>
      </section>

      <figure className="pt-10 lg:px-10 lg:pt-14">
        <div className="relative aspect-[390/460] bg-sunken lg:aspect-[1360/720]">
          <div className="absolute top-[5.2%] left-[5.1%] w-[84.6%] lg:top-[6.7%] lg:left-[3.5%] lg:w-[69.9%]">
            <DeviceFrame
              src={dashboardScreen}
              alt={`Le tableau de bord de l'espace pro${NBSP}: demandes reçues, à traiter et gagnées, taux de conversion et dernières demandes.`}
              sizes="(min-width: 1024px) 66vw, 126vw"
              priority
              className="aspect-square lg:aspect-[950/640]"
            />
          </div>
          <div className="absolute top-[23.9%] left-[52.8%] w-[42.1%] lg:top-[11.1%] lg:left-[68.2%] lg:w-[22.4%]">
            <DeviceFrame
              src={mobileScreen}
              alt="Le site de Menuiserie Lambert sur un téléphone."
              sizes="(min-width: 1024px) 21vw, 42vw"
              priority
              className="aspect-[164/330] lg:aspect-[304/600]"
            />
          </div>
        </div>
        <figcaption className="px-5 pt-3 text-body-s text-text-secondary lg:px-0">
          La vitrine de Menuiserie Lambert sur mobile, et son espace pro.
        </figcaption>
      </figure>

      <section aria-labelledby="etapes" className="px-5 pt-20 lg:px-10 lg:pt-35">
        <h2 id="etapes" className="text-display-l">
          Du site au chantier signé.
        </h2>
        <div className="mt-8 border-b border-border-strong lg:mt-16">
          {STAGES.map(({ title, text, screen, alt }) => (
            <article
              key={title}
              className="flex flex-col gap-3 border-t border-border-strong py-6 lg:grid lg:grid-cols-3 lg:gap-6 lg:py-12"
            >
              <h3 className="font-display text-[1.875rem] leading-[1.1] font-semibold tracking-[-0.02em] lg:text-[2.5rem] lg:leading-[1.05]">
                {title}
              </h3>
              <p className="text-body-m text-text-secondary lg:text-body-l">{text}</p>
              <DeviceFrame
                src={screen}
                alt={alt}
                sizes="(min-width: 1024px) 31vw, 92vw"
                className="aspect-[438/300]"
              />
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="construction"
        className="mt-20 flex flex-col gap-10 bg-inverse px-5 py-16 text-text-inverse lg:mt-35 lg:gap-16 lg:px-10 lg:py-30"
      >
        <h2 id="construction" className="max-w-250 text-display-l">
          Un projet de démonstration, construit comme pour un client.
        </h2>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
          {PROMISES.map(({ title, items }) => (
            <div key={title}>
              <h3 className="text-heading-m">{title}</h3>
              <ul className="mt-3 lg:mt-4">
                {items.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 border-t border-text-tertiary py-3 text-body-m lg:py-3.5 lg:text-body-l"
                  >
                    <Check size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-4 lg:gap-6">
          {FIGURES.map(({ value, label }) => (
            <li key={label} className="flex flex-col gap-2 border-t border-text-tertiary pt-5">
              <span className="font-display text-[2.25rem] leading-none font-bold tracking-[-0.035em] lg:text-[3rem]">
                {value}
              </span>
              <span className="text-body-s">{label}</span>
            </li>
          ))}
        </ul>
        <Link
          href="/sous-le-capot"
          className="flex min-h-11 w-fit items-center gap-2 text-label-m underline-offset-4 hover:underline focus-visible:outline-text-inverse"
        >
          Explorer l'architecture
          <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </section>

      <section
        id="exemples"
        aria-labelledby="exemples-titre"
        className="scroll-mt-6 px-5 pt-20 lg:px-10 lg:pt-35"
      >
        <h2 id="exemples-titre" className="max-w-225 text-display-l">
          Deux entreprises fictives à explorer.
        </h2>
        <ul className="mt-9 grid gap-9 lg:mt-12 lg:grid-cols-2 lg:gap-6">
          {TEMPLATE_SLUGS.map((slug) => {
            const { name, trade, place, screen } = EXAMPLES[slug]
            const url = showcaseUrl(slug)
            return (
              <li key={slug} className="flex flex-col gap-3 lg:gap-5">
                <DeviceFrame
                  src={screen}
                  alt={`L'accueil du site de ${name}.`}
                  sizes="(min-width: 1024px) 47vw, 123vw"
                  className="aspect-[350/300] lg:aspect-[668/420]"
                />
                <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h3 className="text-heading-l">{name}</h3>
                    <p className="mt-1 text-body-s text-text-secondary">
                      {trade}, {place}
                    </p>
                  </div>
                  <NewTabLink
                    href={url}
                    className="flex min-h-11 w-fit items-center gap-2 text-label-m text-brand underline-offset-4 hover:underline lg:min-h-0"
                  >
                    <span>
                      <span className="sr-only">Voir un site exemple{NBSP}: </span>
                      {new URL(url).host}
                    </span>
                    <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
                  </NewTabLink>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section
        aria-labelledby="contact"
        className="mt-20 flex flex-col gap-5 bg-brand px-5 py-14 text-on-brand lg:mt-35 lg:flex-row lg:justify-between lg:gap-10 lg:px-10 lg:py-24"
      >
        <h2 id="contact" className="max-w-190 text-display-l">
          Un projet en tête{NBSP}? Parlons-en.
        </h2>
        <div className="flex max-w-110 flex-col gap-5 lg:pt-4">
          <p className="text-body-m lg:text-body-l">
            Établi est un projet de démonstration de DevGoblin, l'activité de développement web en
            freelance de Thibault Pouch.
          </p>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
            <Button asChild variant="secondary">
              <a href={BOOKING_URL}>Réserver un appel</a>
            </Button>
            <a
              href={DEVGOBLIN_URL}
              className="flex min-h-11 w-fit items-center text-label-m underline underline-offset-4 hover:no-underline focus-visible:outline-on-brand"
            >
              devgoblin.fr
            </a>
          </div>
        </div>
      </section>
    </>
  )
}

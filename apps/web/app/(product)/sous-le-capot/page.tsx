import { NBSP } from '@etabli/shared/labels'
import { ArrowUpRight, Check } from 'lucide-react'
import type { Metadata } from 'next'

import { Architecture } from '../../../components/product/architecture'
import {
  ISOLATION_SAMPLE,
  ISOLATION_SAMPLE_FILE,
} from '../../../components/product/isolation-sample'
import { ADR_URL, API_DOCS_PATH, BOOKING_URL, SOURCE_URL } from '../../../components/product/links'
import { Button } from '../../../components/ui/button'

export const metadata: Metadata = {
  title: 'Sous le capot',
  description:
    "L'architecture d'Établi, l'isolation entre entreprises, le cycle de vie d'une démo, la CI et les choix techniques.",
}

const DEMO_LIFECYCLE = [
  {
    title: 'Au lancement',
    text: 'Les deux entreprises modèles sont copiées, lignes et photos, pour un utilisateur créé pour vous avec un mot de passe aléatoire. Trois lancements par heure et par connexion.',
  },
  {
    title: 'Pendant la démo',
    text: "La copie est cloisonnée comme n'importe quelle entreprise. Ses emails arrivent dans une boîte de démo, où les champs nom, email et téléphone sont masqués, comme les emails et téléphones écrits dans la description.",
  },
  {
    title: 'À la fin',
    text: 'Lignes en base, fichiers et emails sont supprimés quand vous terminez ou après votre départ, au plus tard après deux heures sans activité, et au bout de trois jours maximum.',
  },
]

/** The steps of ci.yml, quality-gate.yml and docker-publish.yml, in the words of each tool. */
const PIPELINE = [
  { name: 'Licences', detail: 'Dépendances permissives' },
  { name: 'Lint', detail: 'Prettier, ESLint' },
  { name: 'Typecheck', detail: 'TypeScript strict' },
  { name: 'Tests', detail: 'Vitest, vraie base PostgreSQL' },
  { name: 'Qualité', detail: 'SonarQube, couverture' },
  { name: 'Images', detail: 'Docker, web et API' },
  { name: 'Essai', detail: 'Une démo, du début à la fin' },
  { name: 'Publication', detail: 'GHCR, depuis main' },
]

/**
 * The medians printed by lighthouse.yml, copied by hand: update them, and the date in the text,
 * from the summary of a run. Measured on 2026-12-23 with Lighthouse 13.9.0.
 */
const LIGHTHOUSE_SCORES = [
  { page: 'Accueil du produit', performance: 100, accessibility: 100 },
  { page: "Accueil d'une vitrine", performance: 100, accessibility: 100 },
  { page: 'Demande de devis', performance: 100, accessibility: 100 },
]

const CHOICES = [
  {
    title: 'Monorepo pnpm',
    text: "Le site, l'API et leurs contrats Zod vivent dans un seul dépôt. Un contrat modifié d'un seul côté se voit dès la compilation.",
  },
  {
    title: 'Next.js 16, App Router',
    text: "Vitrines rendues côté serveur, pour le référencement et la vitesse. Leurs données restent en cache une heure au plus, ou jusqu'à ce que l'API les invalide.",
  },
  {
    title: 'Fastify et Zod',
    text: "Les schémas partagés valident les requêtes et les réponses de l'API, et en génèrent la documentation OpenAPI.",
  },
  {
    title: 'PostgreSQL et Drizzle',
    text: 'Requêtes typées, migrations versionnées, une base partagée et cloisonnée par organization_id.',
  },
  {
    title: 'Better Auth',
    text: "Sessions par cookie de première partie, une organisation par entreprise, sans fournisseur d'identité tiers.",
  },
  {
    title: 'Aucun traceur tiers',
    text: 'Seuls les cookies de session sont utilisés, donc aucun bandeau de consentement.',
  },
]

export default function UnderTheHoodPage() {
  return (
    <div className="flex flex-col gap-20 pt-12 pb-20 lg:gap-35 lg:pt-24 lg:pb-25">
      <header className="flex flex-col gap-5 px-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:px-16">
        <h1 className="max-w-190 font-display text-[clamp(3.25rem,2.32rem+3.81vw,5.75rem)] leading-[1.02] font-extrabold tracking-[-0.045em]">
          Comment Établi est construit.
        </h1>
        <p className="max-w-110 text-body-m text-text-secondary lg:text-body-l">
          Une architecture SaaS classique et robuste, documentée et testée. Le code source est
          public.
        </p>
      </header>

      <section aria-labelledby="architecture" className="px-5 lg:px-16">
        <div className="mb-4 flex flex-col gap-1 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="architecture" className="text-heading-l">
            Architecture
          </h2>
          <p className="text-body-s text-text-secondary">
            Monorepo pnpm{NBSP}: apps/web, apps/api, packages/shared
          </p>
        </div>
        <Architecture />
      </section>

      <section
        aria-labelledby="isolation"
        className="grid gap-8 bg-inverse px-5 py-16 text-text-inverse lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-16 lg:px-16 lg:py-24"
      >
        <div className="flex flex-col gap-6">
          <h2 id="isolation" className="text-display-m">
            Une entreprise ne voit jamais les données d'une autre.
          </h2>
          <p className="text-body-m text-text-inverse-muted">
            Chaque requête sur des données métier est filtrée par organisation. Des tests dédiés
            tentent de lire et de modifier la demande d'une autre entreprise{NBSP}: l'API répond
            404, comme si elle n'existait pas.
          </p>
        </div>
        <figure className="border border-text-tertiary bg-inverse-soft p-4 lg:p-8">
          <figcaption className="font-mono text-[0.8125rem] leading-6 wrap-anywhere text-text-inverse-muted">
            {ISOLATION_SAMPLE_FILE}
          </figcaption>
          <pre className="mt-2 font-mono text-[0.8125rem] leading-6 wrap-anywhere whitespace-pre-wrap">
            <code>{ISOLATION_SAMPLE}</code>
          </pre>
        </figure>
      </section>

      <section aria-labelledby="cycle" className="px-5 lg:px-16">
        <h2 id="cycle" className="text-heading-l">
          La vie d'une démo
        </h2>
        <div className="mt-4 grid gap-6 lg:mt-8 lg:grid-cols-3">
          {DEMO_LIFECYCLE.map(({ title, text }) => (
            <div key={title} className="border-t border-border-strong pt-5">
              <h3 className="text-heading-s">{title}</h3>
              <p className="mt-2 text-body-m text-text-secondary">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="pipeline" className="px-5 lg:px-16">
        <div className="flex flex-col gap-1 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="pipeline" className="text-heading-l">
            Pipeline CI
          </h2>
          <p className="text-body-s text-text-secondary">
            À chaque pull request, puis publication après chaque fusion sur main
          </p>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-2 lg:mt-8 lg:grid-cols-4">
          {PIPELINE.map(({ name, detail }) => (
            <li
              key={name}
              className="flex items-start gap-3 border border-border-subtle bg-elevated p-4"
            >
              <Check
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-brand"
              />
              <div>
                <h3 className="text-label-m">{name}</h3>
                <p className="text-body-s text-text-secondary">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-160 text-body-s text-text-secondary">
          La mise en ligne reste manuelle{NBSP}: chaque image publiée porte le commit dont elle est
          issue, ce qui permet de choisir une version et d'y revenir.
        </p>
      </section>

      <section
        aria-labelledby="lighthouse"
        className="grid gap-6 px-5 lg:grid-cols-[5fr_11fr] lg:gap-16 lg:px-16"
      >
        <div className="flex flex-col gap-4">
          <h2 id="lighthouse" className="text-heading-l">
            Scores Lighthouse
          </h2>
          <p className="max-w-100 text-body-m text-text-secondary">
            Médiane de cinq mesures par page, relevée le 23 décembre 2026 dans la CI, sur un build
            de production servi en local, avec le profil mobile de Lighthouse. Chaque pull request
            refait ces mesures et échoue sous 90 en performance ou 95 en accessibilité.
          </p>
        </div>
        <table aria-labelledby="lighthouse" className="w-full text-left text-body-m">
          <thead className="text-body-s text-text-secondary">
            <tr>
              <th scope="col" className="pb-3 font-normal">
                Page
              </th>
              <th scope="col" className="pb-3 pl-4 text-right font-normal">
                Performance
              </th>
              <th scope="col" className="pb-3 pl-4 text-right font-normal">
                Accessibilité
              </th>
            </tr>
          </thead>
          <tbody>
            {LIGHTHOUSE_SCORES.map(({ page, performance, accessibility }) => (
              <tr key={page} className="border-t border-border-subtle">
                <th scope="row" className="py-5 text-label-m">
                  {page}
                </th>
                <td className="py-5 pl-4 text-right font-mono">{performance}</td>
                <td className="py-5 pl-4 text-right font-mono">{accessibility}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section
        aria-labelledby="choix"
        className="grid gap-6 px-5 lg:grid-cols-[5fr_11fr] lg:gap-16 lg:px-16"
      >
        <div className="flex flex-col gap-4">
          <h2 id="choix" className="text-heading-l">
            Choix techniques
          </h2>
          <p className="max-w-100 text-body-m text-text-secondary">
            Les décisions de structure sont consignées dans des{' '}
            <a href={ADR_URL} className="text-text underline underline-offset-4 hover:no-underline">
              ADR, dans le dépôt
            </a>
            {', avec leur contexte et leurs conséquences.'}
          </p>
        </div>
        <dl>
          {CHOICES.map(({ title, text }) => (
            <div
              key={title}
              className="flex flex-col gap-1.5 border-t border-border-subtle py-5 lg:grid lg:grid-cols-[2fr_3fr] lg:gap-8 lg:py-6"
            >
              <dt className="text-heading-s">{title}</dt>
              <dd className="text-body-m text-text-secondary">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="flex flex-col gap-3 px-5 lg:flex-row lg:items-center lg:px-16">
        <Button asChild icon={ArrowUpRight}>
          <a href={SOURCE_URL}>Voir le code source</a>
        </Button>
        <Button asChild variant="secondary" icon={ArrowUpRight}>
          <a href={API_DOCS_PATH}>Documentation de l'API</a>
        </Button>
        <Button asChild variant="ghost">
          <a href={BOOKING_URL}>Réserver un appel avec DevGoblin</a>
        </Button>
      </div>
    </div>
  )
}

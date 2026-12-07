import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { FinalCta } from '../../../components/site/final-cta'
import { beforeAfterPair, type Project, ProjectCard } from '../../../components/site/project-card'
import { communesSentence, serviceRadiusKm } from '../../../components/site/service-area'
import { ServiceSummary } from '../../../components/site/service-list'
import { BeforeAfter } from '../../../components/ui/before-after'
import { Button } from '../../../components/ui/button'
import { HeroName } from '../../../components/ui/hero-name'
import { Photo } from '../../../components/ui/photo'
import { getSite } from '../../../lib/site'

const SECTION = 'px-5 pt-20 lg:px-10 lg:pt-35'
const SECTION_TITLE = 'text-display-m'

function MoreLink({ href, children }: Readonly<{ href: string; children: string }>) {
  return (
    <Link
      href={href}
      className="group inline-flex w-fit shrink-0 items-center gap-2 text-label-m underline-offset-4 hover:underline"
    >
      {children}
      <ArrowRight
        size={18}
        strokeWidth={1.8}
        aria-hidden="true"
        className="transition-transform group-hover:translate-x-1"
      />
    </Link>
  )
}

/** The first project with a before/after pair: the home page's slider. */
function findShowcasePair(projects: Project[]) {
  for (const project of projects) {
    const pair = beforeAfterPair(project)
    if (pair !== null) return { project, ...pair }
  }
  return null
}

/** The latest projects as a 7/5 split: a large one, and up to two stacked beside it. */
function LatestProjects({ projects }: Readonly<{ projects: Project[] }>) {
  const [first, ...rest] = projects
  if (first === undefined) return null
  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
      <ProjectCard
        project={first}
        sizes="(min-width: 1024px) 56vw, 100vw"
        photoClassName="aspect-[4/3] lg:aspect-auto lg:min-h-80 lg:flex-1"
        className={rest.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}
      />
      {rest.length > 0 && (
        <div className="flex flex-col gap-10 lg:col-span-5">
          {rest.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              sizes="(min-width: 1024px) 40vw, 100vw"
              photoClassName="aspect-[4/3] lg:aspect-auto lg:h-[clamp(12rem,17vw,15rem)]"
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default async function ShowcaseHome({ params }: PageProps<'/sites/[slug]'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()
  const { organization, settings, services, projects } = site

  const showcase = findShowcasePair(projects)
  const latest = projects.filter((project) => project !== showcase?.project).slice(0, 3)
  const radius = serviceRadiusKm(settings.serviceArea)

  return (
    <>
      <section aria-label="Présentation" className="lg:px-10">
        <div className="relative h-125 overflow-hidden bg-inverse lg:h-[clamp(31rem,43vw,39rem)]">
          {settings.heroPhotoUrl !== null && (
            <Photo
              src={settings.heroPhotoUrl}
              alt=""
              sizes="(min-width: 1440px) 1360px, 100vw"
              priority
              className="size-full"
            />
          )}
          <HeroName text={organization.shortName} />
        </div>
        <div className="flex flex-col gap-4 px-5 pt-6 lg:grid lg:grid-cols-12 lg:gap-6 lg:px-0 lg:pt-10">
          <h1 className="text-heading-l lg:col-span-4">{settings.tagline}</h1>
          <p className="text-body-m text-text-secondary lg:col-span-5 lg:text-body-l">
            {settings.description}
          </p>
          <div className="flex flex-col items-start gap-3.5 lg:col-span-3">
            <Button asChild variant="brand" className="w-full lg:w-fit">
              <Link href="/devis">Demander un devis</Link>
            </Button>
            <Link
              href="/realisations"
              className="text-label-m underline underline-offset-4 hover:no-underline"
            >
              Voir les réalisations
            </Link>
          </div>
        </div>
      </section>

      {showcase !== null && (
        <section
          aria-labelledby="avant-apres"
          className={`flex flex-col gap-5 lg:gap-8 ${SECTION}`}
        >
          <h2 id="avant-apres" className={`max-w-225 ${SECTION_TITLE}`}>
            Glissez pour voir le chantier.
          </h2>
          <BeforeAfter
            before={showcase.before}
            after={showcase.after}
            alt={showcase.project.title}
          />
          <div className="flex justify-between gap-6 text-body-s text-text-secondary">
            <p>
              {showcase.project.title}, {showcase.project.city}, {showcase.project.year}
            </p>
            <p aria-hidden="true" className="hidden lg:block">
              Glissez pour comparer
            </p>
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <section
          aria-labelledby="derniers-chantiers"
          className={`flex flex-col gap-7 lg:gap-10 ${SECTION}`}
        >
          <div className="flex items-end justify-between gap-6">
            <h2 id="derniers-chantiers" className={SECTION_TITLE}>
              Derniers chantiers
            </h2>
            <div className="hidden lg:block">
              <MoreLink href="/realisations">Toutes les réalisations</MoreLink>
            </div>
          </div>
          <LatestProjects projects={latest} />
          <div className="lg:hidden">
            <MoreLink href="/realisations">Toutes les réalisations</MoreLink>
          </div>
        </section>
      )}

      {services.length > 0 && (
        <section
          aria-labelledby="savoir-faire"
          className={`flex flex-col gap-6 lg:grid lg:grid-cols-12 ${SECTION}`}
        >
          <h2 id="savoir-faire" className={`lg:col-span-4 ${SECTION_TITLE}`}>
            Ce qu'on sait faire.
          </h2>
          <div className="lg:col-span-8">
            <ServiceSummary services={services} />
          </div>
        </section>
      )}

      {radius !== null && (
        <section
          aria-labelledby="zone"
          className={`flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10 ${SECTION}`}
        >
          <div className="flex max-w-205 flex-col gap-4">
            <h2 id="zone" className={SECTION_TITLE}>
              {organization.city} et {radius} km autour.
            </h2>
            <p className="text-body-m text-text-secondary lg:text-body-l">
              Visite et devis gratuits à {communesSentence(settings.serviceArea)}.
            </p>
          </div>
          <MoreLink href="/zone">Voir la zone d'intervention</MoreLink>
        </section>
      )}

      <FinalCta />
    </>
  )
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { FinalCta } from '../../../../components/site/final-cta'
import { PageHeading } from '../../../../components/site/page-heading'
import { ProjectGallery } from '../../../../components/site/project-gallery'
import { getSite } from '../../../../lib/site'

export const metadata: Metadata = { title: 'Réalisations' }

export default async function ProjectsPage({ params }: PageProps<'/sites/[slug]/realisations'>) {
  const site = await getSite((await params).slug)
  if (site === null) notFound()

  return (
    <>
      <PageHeading
        current="Réalisations"
        title="Nos chantiers, photo par photo."
        lead={`Une sélection de projets récents, réalisés autour de ${site.organization.city}.`}
      />
      <div className="px-5 pt-12 lg:px-10 lg:pt-18">
        {site.projects.length > 0 ? (
          <ProjectGallery projects={site.projects} />
        ) : (
          <p className="text-body-l text-text-secondary">
            Les premières réalisations seront bientôt publiées ici.
          </p>
        )}
      </div>
      <FinalCta />
    </>
  )
}

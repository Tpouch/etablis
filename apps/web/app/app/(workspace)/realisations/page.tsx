import { projectSchema } from '@etabli/shared/project'
import { Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { Button } from '../../../../components/ui/button'
import { NEW_PROJECT_PATH } from '../../../../components/workspace/nav'
import { PageHeader } from '../../../../components/workspace/page-header'
import { ProjectEditor } from '../../../../components/workspace/project-editor'
import { ProjectList } from '../../../../components/workspace/project-list'
import {
  CHOOSE_ORGANIZATION_PATH,
  getWorkspaceSession,
  workspaceGet,
} from '../../../../lib/session'
import { createProject, deleteProject, removeProjectPhoto, updateProject } from './actions'

export const metadata: Metadata = { title: 'Réalisations | Établi' }

function countLabel(published: number, drafts: number): string {
  const plural = (count: number, word: string) => `${String(count)} ${word}${count > 1 ? 's' : ''}`
  return `${plural(published, 'publiée')}, ${plural(drafts, 'brouillon')}`
}

/** The projects of the showcase site, and the editor of the one in the URL (Figma 27:1328). */
export default async function ProjectsPage({ searchParams }: PageProps<'/app/realisations'>) {
  const [{ projet, nouvelle }, session, projects] = await Promise.all([
    searchParams,
    getWorkspaceSession(),
    workspaceGet('/api/app/projects', z.array(projectSchema)),
  ])
  const active = session?.activeOrganization
  if (active == null) redirect(CHOOSE_ORGANIZATION_PATH)
  if (projects === null) throw new Error('The API has no projects route')

  // An unknown project, deleted or of another business, leaves the list alone.
  const selected = projects.find(({ id }) => id === projet) ?? null
  const editing = selected !== null || nouvelle !== undefined
  const published = projects.filter((project) => project.published).length
  const id = selected?.id ?? ''

  return (
    <>
      <PageHeader
        title="Réalisations"
        lead={countLabel(published, projects.length - published)}
        actions={
          <Button asChild icon={Plus} className="w-fit">
            <Link href={NEW_PROJECT_PATH}>Ajouter une réalisation</Link>
          </Button>
        }
      />
      <div className={editing ? 'grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]' : ''}>
        {/* Below `xl`, there is only room for the editor. */}
        <div className={editing ? 'hidden xl:block' : ''}>
          {projects.length === 0 ? (
            <p className="border border-border-subtle bg-elevated p-5 text-body-m text-text-secondary">
              Aucune réalisation pour le moment. Ajoutez la première pour la montrer sur votre site.
            </p>
          ) : (
            <ProjectList projects={projects} selectedId={selected?.id} />
          )}
        </div>
        {editing && (
          <ProjectEditor
            key={id}
            project={selected}
            save={
              selected === null ? createProject.bind(null, active.id) : updateProject.bind(null, id)
            }
            remove={deleteProject.bind(null, id)}
            removePhoto={removeProjectPhoto.bind(null, id)}
          />
        )}
      </div>
    </>
  )
}

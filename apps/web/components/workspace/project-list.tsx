import type { Project } from '@etabli/shared/project'
import { ChevronRight, ImageOff } from 'lucide-react'
import Link from 'next/link'

import { coverPhoto } from '../site/project-card'
import { Photo } from '../ui/photo'
import { projectPath } from './nav'

export type ProjectListProps = { projects: readonly Project[]; selectedId: string | undefined }

/** Published or draft, drawn as the status badge of a request. */
function PublishedBadge({ published }: Readonly<{ published: boolean }>) {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 border border-border-strong px-2 py-[3px] text-label-s">
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 ${published ? 'bg-success' : 'bg-text-tertiary'}`}
      />
      {published ? 'Publiée' : 'Brouillon'}
    </span>
  )
}

/** Every project, drafts included: cards on a wide screen, rows on a narrow one (Figma 27:1439). */
export function ProjectList({ projects, selectedId }: Readonly<ProjectListProps>) {
  return (
    <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
      {projects.map((project) => {
        const cover = coverPhoto(project)
        const photoClass = `size-18 shrink-0 lg:h-42 lg:w-full ${project.published ? '' : 'opacity-60'}`
        return (
          <li key={project.id}>
            <Link
              href={projectPath(project.id)}
              aria-current={project.id === selectedId ? 'true' : undefined}
              className="flex h-full items-center gap-3 border border-border-subtle bg-elevated p-2 transition-colors hover:border-border-strong aria-[current]:border-brand aria-[current]:outline-1 aria-[current]:outline-brand lg:flex-col lg:items-stretch lg:gap-0 lg:p-0"
            >
              {cover === null ? (
                <span
                  className={`flex items-center justify-center bg-sunken text-text-secondary ${photoClass}`}
                >
                  <ImageOff size={20} strokeWidth={1.8} aria-hidden="true" />
                </span>
              ) : (
                <Photo
                  src={cover}
                  alt=""
                  sizes="(min-width: 1024px) 340px, 72px"
                  className={photoClass}
                />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-2 lg:p-4">
                <span className="text-label-m break-words lg:text-heading-s">{project.title}</span>
                <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-text-secondary">
                  <PublishedBadge published={project.published} />
                  <span>
                    {project.category}, {project.year}
                  </span>
                </span>
              </span>
              <ChevronRight
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="mr-1 shrink-0 lg:hidden"
              />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

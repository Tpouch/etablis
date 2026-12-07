import type { SiteView } from '@etabli/shared/site'
import { MapPin } from 'lucide-react'

import { Photo } from '../ui/photo'

export type Project = SiteView['projects'][number]

/** The photo that stands for a project: its "after" shot when it has a pair, else its first one. */
export function coverPhoto(project: Project): string | null {
  const after = project.photos.find((photo) => photo.role === 'after')
  return (after ?? project.photos[0])?.url ?? null
}

/** The before and after shots of a project, when it has both. */
export function beforeAfterPair(project: Project): { before: string; after: string } | null {
  const before = project.photos.find((photo) => photo.role === 'before')
  const after = project.photos.find((photo) => photo.role === 'after')
  return before && after ? { before: before.url, after: after.url } : null
}

export type ProjectCardProps = {
  project: Project
  /** The `sizes` of the photo, for the width the card takes in its layout. */
  sizes: string
  /** Sizes the photo frame: an aspect ratio, a height, or `flex-1` to fill a stretched card. */
  photoClassName: string
  className?: string
  heading?: 'h2' | 'h3'
}

/** A project of the gallery (Figma 8:174): photo, category and year, title, town. */
export function ProjectCard({
  project,
  sizes,
  photoClassName,
  className = '',
  heading: Heading = 'h3',
}: Readonly<ProjectCardProps>) {
  const cover = coverPhoto(project)
  return (
    <article className={`flex flex-col ${className}`}>
      {cover !== null && (
        <Photo src={cover} alt={project.title} sizes={sizes} className={photoClassName} />
      )}
      <div className="flex flex-col gap-1 pt-3.5">
        <p className="text-label-s text-text-secondary">
          {project.category}, {project.year}
        </p>
        <Heading className="text-heading-m">{project.title}</Heading>
        <p className="flex items-center gap-1.5 text-body-s text-text-secondary">
          <MapPin size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          {project.city}
        </p>
      </div>
    </article>
  )
}

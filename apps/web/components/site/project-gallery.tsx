'use client'

import { useState } from 'react'

import { type Project, ProjectCard } from './project-card'

export type Slot = 'wide' | 'narrow' | 'third'
export type GalleryRow = { kind: 'pair' | 'trio'; items: { project: Project; slot: Slot }[] }

/**
 * The rhythm of the gallery (redesign doc §5.4, Figma 42:2590): a pair split 2/3 and 1/3, then
 * three thirds, again and again, with the wide photo switching sides from one pair to the next.
 */
export function galleryRows(projects: readonly Project[]): GalleryRow[] {
  const rows: GalleryRow[] = []
  let start = 0
  while (start < projects.length) {
    const kind = rows.length % 2 === 0 ? 'pair' : 'trio'
    const chunk = projects.slice(start, start + (kind === 'pair' ? 2 : 3))
    // Pairs are rows 0, 2, 4...: the wide photo leads in rows 0, 4, 8... and closes the others.
    const wideIndex = chunk.length === 1 || rows.length % 4 === 0 ? 0 : 1
    const items = chunk.map((project, index) => {
      let slot: Slot = 'third'
      if (kind === 'pair') slot = index === wideIndex ? 'wide' : 'narrow'
      return { project, slot }
    })
    rows.push({ kind, items })
    start += chunk.length
  }
  return rows
}

const SLOT: Record<Slot, { span: string; sizes: string }> = {
  wide: { span: 'lg:col-span-8', sizes: '(min-width: 1024px) 62vw, 100vw' },
  narrow: { span: 'lg:col-span-4', sizes: '(min-width: 1024px) 31vw, 100vw' },
  third: { span: 'lg:col-span-4', sizes: '(min-width: 1024px) 31vw, 100vw' },
}

// The photos of a row share one height, so their captions line up.
const PHOTO_HEIGHT: Record<GalleryRow['kind'], string> = {
  pair: 'aspect-[4/3] lg:aspect-auto lg:h-[clamp(20rem,38vw,37rem)]',
  trio: 'aspect-[4/3] lg:aspect-auto lg:h-[clamp(14rem,24vw,22rem)]',
}

function categoriesOf(projects: readonly Project[]): string[] {
  return [...new Set(projects.map((project) => project.category))]
}

/** Every published project of the site, with a filter by category when there are several. */
export function ProjectGallery({ projects }: Readonly<{ projects: Project[] }>) {
  const [category, setCategory] = useState<string | null>(null)
  const categories = categoriesOf(projects)
  const shown =
    category === null ? projects : projects.filter((project) => project.category === category)

  const filters = [
    { value: null, label: 'Toutes' },
    ...categories.map((value) => ({ value, label: value })),
  ]

  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      {categories.length > 1 && (
        <fieldset className="-mx-5 flex min-w-0 gap-6 overflow-x-auto border-b border-border-subtle px-5 lg:mx-0 lg:gap-8 lg:px-0">
          <legend className="sr-only">Filtrer par catégorie</legend>
          {filters.map(({ value, label }) => {
            const pressed = value === category
            return (
              <button
                key={label}
                type="button"
                aria-pressed={pressed}
                onClick={() => {
                  setCategory(value)
                }}
                className={`-mb-px min-h-11 shrink-0 border-b-2 text-label-m whitespace-nowrap transition-colors ${
                  pressed
                    ? 'border-brand text-text'
                    : 'border-transparent text-text-secondary hover:text-text'
                }`}
              >
                {label}
              </button>
            )
          })}
        </fieldset>
      )}

      {galleryRows(shown).map((row) => (
        <div
          key={row.items.map(({ project }) => project.id).join()}
          className="grid gap-10 lg:grid-cols-12 lg:gap-6"
        >
          {row.items.map(({ project, slot }) => (
            <ProjectCard
              key={project.id}
              project={project}
              heading="h2"
              sizes={SLOT[slot].sizes}
              photoClassName={PHOTO_HEIGHT[row.kind]}
              className={SLOT[slot].span}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

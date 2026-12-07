import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import type { Project } from './project-card'
import { galleryRows, ProjectGallery } from './project-gallery'

const { projects } = siteViewFixture
function many(count: number): Project[] {
  const sample = projects[1]
  if (sample === undefined) throw new Error('fixture changed')
  return Array.from({ length: count }, (_, index) => ({ ...sample, id: `prj-${String(index)}` }))
}

function titles(): string[] {
  return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
}

describe('ProjectGallery', () => {
  it('shows every published project', async () => {
    const { container } = render(<ProjectGallery projects={projects} />)

    expect(titles()).toEqual([
      'Escalier rénové en frêne',
      'Cuisine en chêne massif',
      'Dressing sous pente',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('filters by category, and back to all', async () => {
    const user = userEvent.setup()
    render(<ProjectGallery projects={projects} />)

    const all = screen.getByRole('button', { name: 'Toutes' })
    expect(all.getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Cuisines' }))
    expect(titles()).toEqual(['Cuisine en chêne massif'])
    expect(all.getAttribute('aria-pressed')).toBe('false')

    await user.click(all)
    expect(titles()).toHaveLength(3)
  })

  it('has no filter when every project is in one category', () => {
    render(<ProjectGallery projects={many(2)} />)

    expect(screen.queryByRole('group', { name: 'Filtrer par catégorie' })).toBeNull()
  })
})

describe('galleryRows', () => {
  const slots = (count: number) =>
    galleryRows(many(count)).map((row) => row.items.map((item) => item.slot))

  it('alternates a 2/3 and 1/3 pair with three thirds, the wide photo switching sides', () => {
    expect(slots(10)).toEqual([
      ['wide', 'narrow'],
      ['third', 'third', 'third'],
      ['narrow', 'wide'],
      ['third', 'third', 'third'],
    ])
  })

  it('gives a lone project of a pair the wide slot', () => {
    expect(slots(1)).toEqual([['wide']])
    expect(slots(6)).toEqual([['wide', 'narrow'], ['third', 'third', 'third'], ['wide']])
  })

  it('has no row without projects', () => {
    expect(galleryRows([])).toEqual([])
  })
})

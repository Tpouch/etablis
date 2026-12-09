import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import ProjectsPage, { metadata } from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderPage(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await ProjectsPage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('ProjectsPage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('shows every published project', async () => {
    const { container } = await renderPage()

    expect(metadata.title).toBe('Réalisations')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Nos chantiers, photo par photo.',
    )
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      ...siteViewFixture.projects.map((project) => project.title),
      'Un projet ? Décrivez-le en trois minutes.',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('says so when no project is published yet', async () => {
    await renderPage({ ...siteViewFixture, projects: [] })

    expect(screen.getByText('Les premières réalisations seront bientôt publiées ici.')).toBeTruthy()
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

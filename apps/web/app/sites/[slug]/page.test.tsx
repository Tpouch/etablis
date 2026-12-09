import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../lib/site'
import ShowcaseHome from './page'

vi.mock('../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderHome(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await ShowcaseHome({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('ShowcaseHome', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('opens on the short name over the hero photo, and the tagline as its title', async () => {
    const { container } = await renderHome()

    const hero = screen.getByRole('region', { name: 'Présentation' })
    expect(within(hero).getByText('Lambert')).toBeTruthy()
    expect(hero.querySelector('img[fetchpriority="high"]')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Menuisier à Annecy depuis 2009.',
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('leads to the quote form', async () => {
    await renderHome()

    const ctas = screen.getAllByRole('link', { name: 'Demander un devis' })
    expect(ctas.length).toBeGreaterThan(0)
    for (const cta of ctas) expect(cta.getAttribute('href')).toBe('/devis')
  })

  it('shows one before/after slider, from the project that has a pair', async () => {
    await renderHome()

    expect(screen.getAllByRole('slider')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Escalier rénové en frêne, avant' })).toBeTruthy()
    expect(screen.getByText('Escalier rénové en frêne, Talloires, 2025')).toBeTruthy()
  })

  it('lists the other projects, the services and the service area', async () => {
    await renderHome()

    const latest = screen.getByRole('region', { name: 'Derniers chantiers' })
    expect(
      within(latest)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Cuisine en chêne massif', 'Dressing sous pente'])
    const services = screen.getByRole('region', { name: "Ce qu'on sait faire." })
    expect(within(services).getAllByRole('link')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: 'Annecy et 30 km autour.' })).toBeTruthy()
  })

  it('leaves out the sections the business has no data for', async () => {
    await renderHome({
      ...siteViewFixture,
      settings: { ...siteViewFixture.settings, heroPhotoUrl: null, serviceArea: { communes: [] } },
      services: [],
      projects: [],
    })

    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Un projet ? Décrivez-le en trois minutes.',
    ])
    expect(screen.getByText('Lambert')).toBeTruthy()
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderHome(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

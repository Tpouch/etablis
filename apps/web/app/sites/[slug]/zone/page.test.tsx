import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import ZonePage, { metadata } from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderPage(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await ZonePage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('ZonePage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('groups the communes under the two band headings', async () => {
    const { container } = await renderPage()

    expect(metadata.title).toBe("Zone d'intervention")
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Annecy et 30 km autour.')
    const near = screen.getByRole('region', { name: 'Moins de 15 km' })
    const far = screen.getByRole('region', { name: 'De 15 à 30 km' })
    expect(within(near).getAllByRole('listitem')).toHaveLength(4)
    expect(
      within(far)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Talloires', 'Thônes', 'Faverges'])
    const further = screen.getByRole('region', { name: 'Plus loin ?' })
    expect(
      within(further).getByRole('link', { name: 'Demander un devis' }).getAttribute('href'),
    ).toBe('/devis')
    expect((await axe(container)).violations).toEqual([])
  })

  it('has a title without a radius when no commune is listed', async () => {
    await renderPage({
      ...siteViewFixture,
      settings: { ...siteViewFixture.settings, serviceArea: { communes: [] } },
    })

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Annecy et alentours.')
    expect(screen.queryByRole('region', { name: 'Moins de 15 km' })).toBeNull()
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

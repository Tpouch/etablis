import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import ServicesPage, { metadata } from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderPage(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await ServicesPage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('ServicesPage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('details every visible service, in order', async () => {
    const { container } = await renderPage()

    expect(metadata.title).toBe('Services')
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
    expect(screen.getAllByRole('article').map((article) => article.id)).toEqual([
      'svc-cuisines',
      'svc-escaliers',
      'svc-dressings',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('says so when the business has no service yet', async () => {
    await renderPage({ ...siteViewFixture, services: [] })

    expect(screen.queryByRole('article')).toBeNull()
    expect(screen.getByText('Les prestations seront bientôt présentées ici.')).toBeTruthy()
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import QuotePage from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

async function renderPage(site: SiteView | null) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await QuotePage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('QuotePage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
    vi.unstubAllEnvs()
  })

  it('opens the form on its first step', async () => {
    const { container } = await renderPage(siteViewFixture)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/^Quel type de travaux/)
    expect((await axe(container)).violations).toEqual([])
  })

  it('invites the visitor of a template site to launch a demo instead', async () => {
    vi.stubEnv('PUBLIC_ORIGIN', 'http://localhost:3013')
    await renderPage({ ...siteViewFixture, acceptsRequests: false })

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Ce site est un modèle de démonstration',
    )
    expect(
      screen.getByRole('link', { name: 'Lancer ma démo, nouvel onglet' }).getAttribute('href'),
    ).toBe('http://localhost:3013/demo')
    expect(document.querySelector('form')).toBeNull()
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

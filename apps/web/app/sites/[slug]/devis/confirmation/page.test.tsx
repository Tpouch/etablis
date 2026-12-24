import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../../lib/site'
import QuoteConfirmationPage from './page'

vi.mock('../../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`)
  },
}))

async function renderPage(
  searchParams: { ref?: string | string[] },
  site: SiteView | null = siteViewFixture,
) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await QuoteConfirmationPage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve(searchParams),
    }),
  )
}

describe('QuoteConfirmationPage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
    vi.unstubAllEnvs()
  })

  it('shows the reference and the way to the workspace', async () => {
    vi.stubEnv('PUBLIC_ORIGIN', 'http://localhost:3013')
    const { container } = await renderPage({ ref: 'DEV-2026-0142' })

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Demande envoyée.')
    expect(screen.getByText('DEV-2026-0142')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: "Ouvrir l'espace pro, nouvel onglet" }).getAttribute('href'),
    ).toBe('http://localhost:3013/app')
    expect((await axe(container)).violations).toEqual([])
  })

  it.each([{}, { ref: 'Appelez le 0800' }, { ref: ['DEV-2026-0142', 'DEV-2026-0143'] }])(
    'goes back to the form without a readable reference: %j',
    async (searchParams) => {
      await expect(renderPage(searchParams)).rejects.toThrow('NEXT_REDIRECT /devis')
    },
  )

  it('confirms nothing on a template site, which takes no request', async () => {
    await expect(
      renderPage({ ref: 'DEV-2026-0142' }, { ...siteViewFixture, acceptsRequests: false }),
    ).rejects.toThrow('NEXT_REDIRECT /devis')
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage({ ref: 'DEV-2026-0142' }, null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

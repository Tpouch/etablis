import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import LegalNoticePage, { metadata } from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderPage(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await LegalNoticePage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('LegalNoticePage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('says the business is fictional and gives its details', async () => {
    const { container } = await renderPage()

    expect(metadata.title).toBe('Mentions légales')
    const publisher = screen.getByRole('region', { name: 'Éditeur du site' }).textContent
    expect(publisher).toContain(
      "Menuiserie Lambert, entreprise fictive créée pour la démonstration d'Établi.",
    )
    expect(publisher).toContain('12 rue des Artisans, 74940 Annecy')
    expect(publisher).toContain('04 65 71 12 34')
    expect(publisher).toContain('contact@lambert.example')
    expect(
      screen.getByRole('link', { name: 'politique de confidentialité' }).getAttribute('href'),
    ).toBe('/confidentialite')
    expect((await axe(container)).violations).toEqual([])
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

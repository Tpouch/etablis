import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteView } from '@etabli/shared/site'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getSite } from '../../../../lib/site'
import PrivacyPage, { metadata } from './page'

vi.mock('../../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

async function renderPage(site: SiteView | null = siteViewFixture) {
  vi.mocked(getSite).mockResolvedValue(site)
  return render(
    await PrivacyPage({
      params: Promise.resolve({ slug: 'menuiserie-lambert' }),
      searchParams: Promise.resolve({}),
    }),
  )
}

describe('PrivacyPage', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('says the business is fictional and that demo data is deleted within 3 days', async () => {
    const { container } = await renderPage()

    expect(metadata.title).toBe('Politique de confidentialité')
    const retention = screen.getByRole('region', { name: 'Durée de conservation' }).textContent
    expect(retention).toContain('Menuiserie Lambert est une entreprise fictive')
    expect(retention).toContain('au plus tard 3 jours après son lancement')
    expect(screen.getByRole('region', { name: 'Vos droits' }).textContent).toContain(
      'contact@lambert.example',
    )
    const contents = screen.getByRole('navigation', { name: 'Sommaire' })
    expect(
      within(contents)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Données collectées',
      'Finalité et base légale',
      'Durée de conservation',
      'Destinataires',
      'Vos droits',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('lists everything the quote form collects, and the draft kept in the browser', async () => {
    await renderPage()

    const collected = screen.getByRole('region', { name: 'Données collectées' }).textContent
    for (const data of [
      'type de travaux',
      'description du projet',
      'commune du chantier',
      'photos facultatives',
      'budget',
      'délai',
      "dépend d'un autre chantier",
      'nom',
      'téléphone',
      'adresse e-mail',
      'préférence de contact',
    ]) {
      expect(collected).toContain(data)
    }
    expect(collected).toMatch(/brouillon.*onglet.*jusqu'à l'envoi.*fermeture/)
  })

  it('answers 404 for an unknown site', async () => {
    await expect(renderPage(null)).rejects.toThrow('NEXT_NOT_FOUND')
  })
})

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import UnknownShowcasePage, { metadata as unknownPageMetadata } from './[...rest]/page'
import ShowcaseNotFound, { metadata } from './not-found'

describe('ShowcaseNotFound', () => {
  it('leads back home, to the quote form and to the main pages', async () => {
    const { container } = render(<ShowcaseNotFound />)

    expect(metadata.title).toBe('Page introuvable')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Cette page a quitté le chantier.',
    )
    expect(screen.getByRole('link', { name: "Retour à l'accueil" }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Demander un devis' }).getAttribute('href')).toBe(
      '/devis',
    )
    const useful = screen.getByRole('navigation', { name: 'Pages utiles' })
    expect(
      within(useful)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/services', '/realisations', '/zone'])
    expect((await axe(container)).violations).toEqual([])
  })
})

describe('UnknownShowcasePage', () => {
  it('renders the site 404 itself, so the server sends it whole', () => {
    render(<UnknownShowcasePage />)

    expect(unknownPageMetadata).toBe(metadata)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Cette page a quitté le chantier.',
    )
  })
})

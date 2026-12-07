import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { LegalSections } from './legal-sections'

const sections = [
  { id: 'editeur', title: 'Éditeur du site', body: <p>Une entreprise fictive.</p> },
  { id: 'hebergement', title: 'Hébergement', body: <p>Chez Établi.</p> },
]

describe('LegalSections', () => {
  it('lists the sections in a table of contents that links to each one', async () => {
    const { container } = render(<LegalSections sections={sections} />)

    const contents = screen.getByRole('navigation', { name: 'Sommaire' })
    expect(
      within(contents)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Éditeur du site', '#editeur'],
      ['Hébergement', '#hebergement'],
    ])
    const editeur = screen.getByRole('region', { name: 'Éditeur du site' })
    expect(editeur.id).toBe('editeur')
    expect(editeur.textContent).toContain('Une entreprise fictive.')
    expect((await axe(container)).violations).toEqual([])
  })
})

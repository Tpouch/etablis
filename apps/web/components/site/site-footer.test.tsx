import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { SiteFooter } from './site-footer'

function renderFooter() {
  return render(<SiteFooter site={siteViewFixture} productHref="https://etabli.devgoblin.fr" />)
}

describe('SiteFooter', () => {
  it('states that the business is fictional, apart from its tagline', async () => {
    const { container } = renderFooter()

    expect(screen.getByText('Menuisier à Annecy depuis 2009.').tagName).toBe('P')
    expect(screen.getByText('Entreprise fictive créée pour la démonstration.').tagName).toBe('P')
    expect((await axe(container)).violations).toEqual([])
  })

  it('links the phone number and the email address', () => {
    renderFooter()

    expect(screen.getByRole('link', { name: '04 65 71 12 34' }).getAttribute('href')).toBe(
      'tel:0465711234',
    )
    expect(screen.getByRole('link', { name: 'contact@lambert.example' }).getAttribute('href')).toBe(
      'mailto:contact@lambert.example',
    )
    expect(screen.getByText('12 rue des Artisans, 74940 Annecy').closest('a')).toBeNull()
  })

  it('credits Établi with a link to the product', () => {
    renderFooter()

    expect(
      screen
        .getByRole('link', { name: 'Site propulsé par Établi, nouvel onglet' })
        .getAttribute('href'),
    ).toBe('https://etabli.devgoblin.fr')
  })
})

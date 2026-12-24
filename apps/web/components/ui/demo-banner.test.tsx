import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { DemoBanner } from './demo-banner'

describe('DemoBanner', () => {
  it('says the site is a demo of a fictional business', async () => {
    const { container } = render(<DemoBanner />)

    expect(screen.getByText('Site de démonstration, entreprise fictive')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })

  it('links to the product when given its address', async () => {
    const { container } = render(<DemoBanner productHref="https://etabli.devgoblin.fr" />)

    const link = screen.getByRole('link', { name: /Établi, nouvel onglet$/ })
    expect(link.getAttribute('href')).toBe('https://etabli.devgoblin.fr')
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect((await axe(container)).violations).toEqual([])
  })
})

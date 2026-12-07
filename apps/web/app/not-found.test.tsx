import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import NotFound, { metadata } from './not-found'

describe('NotFound', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('leads back to the product home page, on the product host', async () => {
    // Prerendered at build time, without PUBLIC_ORIGIN.
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('PUBLIC_ORIGIN', '')
    const { container } = render(<NotFound />)

    expect(metadata.title).toBe('Page introuvable | Établi')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Rien à cette adresse.')
    expect(
      [
        screen.getByRole('link', { name: 'Établi' }),
        screen.getByRole('link', { name: 'Retour à Établi' }),
      ].map((link) => link.getAttribute('href')),
    ).toEqual(['/', '/'])
    expect((await axe(container)).violations).toEqual([])
  })
})

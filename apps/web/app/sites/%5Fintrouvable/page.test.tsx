import { render, screen } from '@testing-library/react'
import { connection } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import UnknownSitePage, { metadata } from './page'

vi.mock('next/server', () => ({ connection: vi.fn(() => Promise.resolve()) }))

describe('UnknownSitePage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders on request and leads to the product by absolute links, off the unknown host', async () => {
    vi.stubEnv('PUBLIC_ORIGIN', 'https://etabli.devgoblin.fr')
    render(await UnknownSitePage())

    expect(connection).toHaveBeenCalled()
    expect(metadata.title).toBe('Page introuvable | Établi')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Rien à cette adresse.')
    expect(
      [
        screen.getByRole('link', { name: 'Établi' }),
        screen.getByRole('link', { name: 'Retour à Établi' }),
      ].map((link) => link.getAttribute('href')),
    ).toEqual(['https://etabli.devgoblin.fr', 'https://etabli.devgoblin.fr'])
  })
})

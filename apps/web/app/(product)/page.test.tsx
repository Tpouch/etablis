import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import HomePage from './page'

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }))

describe('product home page', () => {
  beforeEach(() => {
    vi.stubEnv('PUBLIC_ORIGIN', 'https://etabli.devgoblin.fr')
    vi.stubEnv('ROOT_DOMAIN', 'etabli.devgoblin.fr')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('links to the two example sites and launches a demo', async () => {
    const { container } = render(await HomePage())

    const examples = screen.getAllByRole('link', { name: /Voir un site exemple.*nouvel onglet/ })
    expect(examples.map((link) => link.getAttribute('href'))).toEqual([
      'https://menuiserie-lambert.etabli.devgoblin.fr',
      'https://morel-paysage.etabli.devgoblin.fr',
    ])
    expect(screen.getAllByRole('button', { name: 'Lancer la démo' })).toHaveLength(1)
    expect(container.textContent).toContain('projet de démonstration de DevGoblin')
    expect(container.textContent).not.toMatch(/vrai produit|studio/i)
    expect((await axe(container)).violations).toEqual([])
  })
})

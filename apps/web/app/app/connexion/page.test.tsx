import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getWorkspaceSession } from '../../../lib/session'
import LoginPage from './page'

vi.mock('../../../lib/session', () => ({ getWorkspaceSession: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

beforeEach(() => {
  vi.mocked(getWorkspaceSession).mockReset().mockResolvedValue(null)
})

describe('LoginPage', () => {
  it('shows the form, and the way to a demo', async () => {
    const { container } = render(await LoginPage())

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Connexion à votre atelier.')
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy()
    const demo = screen.getByRole('link', { name: 'Lancez une démo privée' })
    expect(demo.getAttribute('href')).toBe('/demo')
    expect((await axe(container)).violations).toEqual([])
  })

  it('sends a signed-in user to the workspace', async () => {
    vi.mocked(getWorkspaceSession).mockResolvedValue({
      user: { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' },
      activeOrganization: null,
      organizations: [],
    })

    await expect(LoginPage()).rejects.toThrow('REDIRECT /app')
  })
})

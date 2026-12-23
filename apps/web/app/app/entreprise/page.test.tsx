import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getWorkspaceSession } from '../../../lib/session'
import ChooseOrganizationPage from './page'

vi.mock('../../../lib/session', async (importActual) => ({
  ...(await importActual<typeof import('../../../lib/session')>()),
  getWorkspaceSession: vi.fn(),
}))
vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

const user = { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' }
const lambert = {
  id: 'org-lambert',
  name: 'Menuiserie Lambert',
  slug: 'menuiserie-lambert',
  trade: 'Menuisier',
  city: 'Annecy',
}
const mockSession = vi.mocked(getWorkspaceSession)

beforeEach(() => {
  mockSession.mockReset()
})

describe('ChooseOrganizationPage', () => {
  it('offers the businesses of the user', async () => {
    mockSession.mockResolvedValue({ user, activeOrganization: null, organizations: [lambert] })
    const { container } = render(await ChooseOrganizationPage())

    expect(screen.getByRole('button', { name: /Menuiserie Lambert/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('leaves a way out to a user without any business', async () => {
    mockSession.mockResolvedValue({ user, activeOrganization: null, organizations: [] })
    render(await ChooseOrganizationPage())

    expect(screen.getByText(/rattaché à aucune entreprise/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeTruthy()
  })

  it('offers no way out of a demo, whose visitor could not sign back in', async () => {
    const demo = { ...lambert, demoInstanceId: 'demo-1' }
    mockSession.mockResolvedValue({ user, activeOrganization: null, organizations: [demo] })
    render(await ChooseOrganizationPage())

    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).toBeNull()
  })

  it('leads to the login page without a session', async () => {
    mockSession.mockResolvedValue(null)

    await expect(ChooseOrganizationPage()).rejects.toThrow('REDIRECT /app/connexion')
  })
})

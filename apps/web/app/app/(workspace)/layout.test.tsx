import { requestListFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getWorkspaceSession, workspaceGet } from '../../../lib/session'
import WorkspaceLayout from './layout'

vi.mock('../../../lib/session', async (importActual) => ({
  ...(await importActual<typeof import('../../../lib/session')>()),
  getWorkspaceSession: vi.fn(),
  workspaceGet: vi.fn(),
}))
vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/app',
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

const lambert = {
  id: 'org-lambert',
  name: 'Menuiserie Lambert',
  slug: 'menuiserie-lambert',
  trade: 'Menuisier',
  city: 'Annecy',
}
const session = {
  user: { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' },
  activeOrganization: lambert,
  organizations: [lambert],
}

const renderLayout = async () => render(await WorkspaceLayout({ children: <h1>Page</h1> }))

beforeEach(() => {
  vi.mocked(getWorkspaceSession).mockReset().mockResolvedValue(session)
  vi.mocked(workspaceGet).mockReset().mockResolvedValue(requestListFixture)
})

describe('WorkspaceLayout', () => {
  it('wraps the page in the shell, with the number of unread requests', async () => {
    const { container } = await renderLayout()

    expect(screen.getByRole('main').textContent).toBe('Page')
    // In the sidebar and in the tab bar: only one of them is displayed.
    expect(screen.getAllByRole('link', { name: 'Demandes, 2 non lues' })).toHaveLength(2)
    // The two navigations are never displayed together, so their shared name is fine.
    const { violations } = await axe(container, {
      rules: { 'landmark-unique': { enabled: false } },
    })
    expect(violations).toEqual([])
  })

  it('counts the unread requests beyond the first page', async () => {
    vi.mocked(workspaceGet).mockResolvedValue({ ...requestListFixture, unreadCount: 34 })
    await renderLayout()

    expect(screen.getAllByRole('link', { name: 'Demandes, 34 non lues' })).toHaveLength(2)
  })

  it.each([
    ['demo-1', 1],
    [null, 0],
  ])('has a demo bar only in a demo: %s', async (demoInstanceId, count) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    )
    vi.mocked(getWorkspaceSession).mockResolvedValue({
      ...session,
      activeOrganization: { ...lambert, demoInstanceId },
    })
    await renderLayout()

    expect(screen.queryAllByRole('region', { name: 'Votre démo' })).toHaveLength(count)
    vi.unstubAllGlobals()
  })

  it('leads to the login page without a session', async () => {
    vi.mocked(getWorkspaceSession).mockResolvedValue(null)

    await expect(renderLayout()).rejects.toThrow('REDIRECT /app/connexion')
    expect(workspaceGet).not.toHaveBeenCalled()
  })

  it('leads to the choice of a business when none is active', async () => {
    vi.mocked(getWorkspaceSession).mockResolvedValue({ ...session, activeOrganization: null })

    await expect(renderLayout()).rejects.toThrow('REDIRECT /app/entreprise')
    expect(workspaceGet).not.toHaveBeenCalled()
  })
})

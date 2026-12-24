import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { sessionFixture, siteEditFixture } from '../../../../components/workspace/test-site'
import { getWorkspaceSession, workspaceGet } from '../../../../lib/session'
import SitePage from './page'

vi.mock('../../../../lib/session', () => ({
  CHOOSE_ORGANIZATION_PATH: '/app/entreprise',
  getWorkspaceSession: vi.fn(),
  workspaceGet: vi.fn(),
}))
vi.mock('./actions', () => ({ saveSite: vi.fn(), removeLogo: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

beforeEach(() => {
  vi.mocked(getWorkspaceSession).mockReset().mockResolvedValue(sessionFixture)
  vi.mocked(workspaceGet).mockReset().mockResolvedValue(siteEditFixture)
})

describe('SitePage', () => {
  it('shows the editor of the active business, and the way to its site', async () => {
    const { container } = render(await SitePage())

    expect(workspaceGet).toHaveBeenCalledWith('/api/app/site', expect.anything())
    expect(screen.getByDisplayValue('Menuiserie Lambert')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Voir le site, nouvel onglet' }).getAttribute('href'),
    ).toContain('menuiserie-lambert.')
    expect((await axe(container)).violations).toEqual([])
  })

  it('leads to the choice of a business when none is active', async () => {
    vi.mocked(getWorkspaceSession).mockResolvedValue({
      ...sessionFixture,
      activeOrganization: null,
    })

    await expect(SitePage()).rejects.toThrow('REDIRECT /app/entreprise')
  })

  it('fails loudly without a site', async () => {
    vi.mocked(workspaceGet).mockResolvedValue(null)

    await expect(SitePage()).rejects.toThrow('has no site')
  })
})

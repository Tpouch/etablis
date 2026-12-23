import { dashboardFixture, requestListFixture } from '@etabli/shared/fixtures'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getWorkspaceSession, workspaceGet } from '../../../lib/session'
import DashboardPage from './page'

vi.mock('../../../lib/session', () => ({ getWorkspaceSession: vi.fn(), workspaceGet: vi.fn() }))

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await DashboardPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  )

/** The API's answers: the figures of the period, and the whole inbox. */
function answer(dashboard: unknown, inbox: unknown = requestListFixture) {
  vi.mocked(workspaceGet).mockImplementation((path) =>
    Promise.resolve((path.startsWith('/api/app/dashboard') ? dashboard : inbox) as never),
  )
}

const requestedPaths = () => vi.mocked(workspaceGet).mock.calls.map(([path]) => path)

/** The text of the figure under a label. */
const figure = (label: string) => screen.getByText(label).nextElementSibling?.textContent

beforeEach(() => {
  vi.mocked(getWorkspaceSession)
    .mockReset()
    .mockResolvedValue({
      user: { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' },
      activeOrganization: null,
      organizations: [],
    })
  vi.mocked(workspaceGet).mockReset()
  answer(dashboardFixture)
})

describe('DashboardPage', () => {
  it('shows the figures of the last 30 days and the newest requests', async () => {
    const { container } = await renderPage()

    expect(requestedPaths()).toContain('/api/app/dashboard?range=30d')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Bonjour Julien')
    expect(figure('Demandes reçues')).toBe('7')
    expect(figure('À traiter')).toBe('2')
    expect(figure('Demandes gagnées')).toBe('1')
    expect(figure('Taux de conversion')).toBe('50\u00A0%')
    expect(figure('Perdues')).toBe('1')
    const recent = within(screen.getByRole('region', { name: 'Dernières demandes' }))
    // Each request is there as a row and as a card, of which one is displayed.
    expect(recent.getAllByText('Claire Martin')).toHaveLength(2)
    expect((await axe(container)).violations).toEqual([])
  })

  it('counts the requests to handle whatever the period', async () => {
    const countsByStatus = { ...requestListFixture.countsByStatus, new: 5 }
    answer(dashboardFixture, { ...requestListFixture, countsByStatus })
    await renderPage()

    expect(figure('À traiter')).toBe('5')
  })

  it('switches to 90 days', async () => {
    await renderPage({ range: '90d' })

    expect(requestedPaths()).toContain('/api/app/dashboard?range=90d')
    expect(screen.getByRole('link', { current: true }).textContent).toBe('90 jours')
  })

  it('falls back to 30 days for an unknown period', async () => {
    await renderPage({ range: '1y' })

    expect(requestedPaths()).toContain('/api/app/dashboard?range=30d')
  })

  it('stands without any request', async () => {
    answer({
      range: '30d',
      countsByStatus: { new: 0, in_progress: 0, quote_sent: 0, won: 0, lost: 0 },
      conversionRate: null,
      recent: [],
    })
    await renderPage()

    expect(figure('Taux de conversion')).toBe('Aucun')
    expect(screen.getByText(/Aucune demande pour le moment/)).toBeTruthy()
  })
})

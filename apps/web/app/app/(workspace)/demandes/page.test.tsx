import { requestListFixture } from '@etabli/shared/fixtures'
import { requestListQuerySchema } from '@etabli/shared/requests'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { SEARCH_MAX_LENGTH } from '../../../../components/workspace/request-search'
import { workspaceGet } from '../../../../lib/session'
import InboxPage from './page'

vi.mock('../../../../lib/session', () => ({ workspaceGet: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))
// The real one needs the App Router around it.
vi.mock('next/form', () => ({
  default: (props: React.ComponentProps<'form'>) => <form {...props} />,
}))

const get = vi.mocked(workspaceGet)

const renderPage = async (searchParams: Record<string, string | string[]> = {}) =>
  render(
    await InboxPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  )

const requestedPath = () => get.mock.lastCall?.[0]
const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')

beforeEach(() => {
  get.mockReset().mockResolvedValue(requestListFixture)
})

describe('InboxPage', () => {
  it('lists the requests, with a count for each status', async () => {
    const { container } = await renderPage()

    expect(requestedPath()).toBe('/api/app/requests')
    const tabs = within(screen.getByRole('navigation', { name: 'Filtrer par statut' }))
    expect(tabs.getAllByRole('link').map((tab) => tab.textContent)).toEqual([
      'Toutes 7',
      'Nouvelles 2',
      'En cours 2',
      'Devis envoyé 1',
      'Gagnées 1',
      'Perdues 1',
    ])
    expect(tabs.getByRole('link', { current: 'page' }).textContent).toBe('Toutes 7')
    // As a row and as a card, of which one is displayed.
    expect(screen.getAllByText('Léa Moreau')).toHaveLength(2)
    expect(screen.getByText('Affichage de 1 à 7 sur 7')).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('asks the API for the status, search and page of the URL', async () => {
    get.mockResolvedValue({ ...requestListFixture, total: 45 })
    await renderPage({ status: 'in_progress', q: ' chêne & co ', page: '2' })

    expect(requestedPath()).toBe('/api/app/requests?status=in_progress&q=ch%C3%AAne+%26+co&page=2')
    expect(screen.getByText('Affichage de 21 à 40 sur 45')).toBeTruthy()
    expect(href('Page suivante')).toBe(
      '/app/demandes?status=in_progress&q=ch%C3%AAne+%26+co&page=3',
    )
    expect(href('Page précédente')).toBe('/app/demandes?status=in_progress&q=ch%C3%AAne+%26+co')
    // A tab keeps the search, and starts at the first page.
    expect(href('Gagnées 1')).toBe('/app/demandes?status=won&q=ch%C3%AAne+%26+co')
  })

  it('searches within the status on display', async () => {
    const { container } = await renderPage({ status: 'won', q: 'Annecy' })

    const form = container.querySelector('form')
    expect(form && Object.fromEntries(new FormData(form))).toEqual({ status: 'won', q: 'Annecy' })
  })

  it.each<Record<string, string | string[]>>([
    { status: 'archived' },
    { page: '0' },
    { page: 'deux' },
    { q: ['a', 'b'] },
    { q: 'a'.repeat(81) },
  ])('shows the whole inbox for the unusable query %o', async (searchParams) => {
    await renderPage(searchParams)

    expect(requestedPath()).toBe('/api/app/requests')
  })

  it.each([
    [{}, 'Aucune demande pour le moment'],
    [{ q: 'zinc' }, 'Aucune demande ne correspond à « zinc »'],
    [{ status: 'won' }, 'Aucune demande à afficher ici'],
  ])('explains an empty list for %o', async (searchParams, message) => {
    get.mockResolvedValue({ ...requestListFixture, items: [], total: 0 })
    await renderPage(searchParams)

    expect(screen.getByText(new RegExp(message))).toBeTruthy()
    expect(screen.queryByText(/Affichage de/)).toBeNull()
  })

  it.each([
    [45, '/app/demandes?status=won&q=Annecy&page=3'],
    [0, '/app/demandes?status=won&q=Annecy'],
  ])('leads past the last page of %i requests back to it', async (total, path) => {
    get.mockResolvedValue({ ...requestListFixture, items: [], total })

    await expect(renderPage({ status: 'won', q: 'Annecy', page: '9' })).rejects.toThrow(
      `REDIRECT ${path}`,
    )
  })

  it('lets the search hold as much as the shared schema accepts', () => {
    const accepts = (length: number) =>
      requestListQuerySchema.safeParse({ q: 'a'.repeat(length) }).success

    expect(accepts(SEARCH_MAX_LENGTH)).toBe(true)
    expect(accepts(SEARCH_MAX_LENGTH + 1)).toBe(false)
  })
})

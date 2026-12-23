import { requestDetailFixture } from '@etabli/shared/fixtures'
import type { RequestDetail } from '@etabli/shared/requests'
import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { workspaceGet } from '../../../../../lib/session'
import RequestPage from './page'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('../../../../../lib/session', () => ({ workspaceGet: vi.fn() }))
vi.mock('./actions', () => ({ addNote: vi.fn(), changeStatus: vi.fn() }))
vi.mock('next/navigation', () => {
  const router = { refresh }
  return { useRouter: () => router }
})

async function renderPage(request: RequestDetail | null = requestDetailFixture, id = 'req-0142') {
  vi.mocked(workspaceGet).mockResolvedValue(request)
  return render(
    await RequestPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }),
  )
}

const card = (name: string) => within(screen.getByRole('region', { name }))

beforeEach(() => {
  refresh.mockReset()
  vi.mocked(workspaceGet).mockReset()
})

describe('RequestPage', () => {
  it('shows the project, the photos and how to reach the customer', async () => {
    const { container } = await renderPage()

    expect(vi.mocked(workspaceGet).mock.lastCall?.[0]).toBe('/api/app/requests/req-0142')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Claire Martin')
    expect(screen.getByText('DEV-2026-0142').className).toContain('font-mono')
    const project = card('Projet')
    expect(project.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      'Agencement et dressing',
      '5\u00A0000 - 10\u00A0000\u00A0€',
      'Dans les 3 mois',
      'Seynod',
    ])
    expect(project.getByText(/chambre parentale/)).toBeTruthy()
    const contact = card('Coordonnées')
    expect(contact.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      'tel:0639981234',
      'mailto:claire.martin@mail.example',
    ])
    expect(contact.getByText('Préfère le téléphone')).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('loads the private photos from the API itself, not through the image optimizer', async () => {
    await renderPage()

    const photos = card('Photos').getAllByRole('img')
    expect(photos.map((photo) => photo.getAttribute('src'))).toEqual(
      requestDetailFixture.photos.map(({ url }) => url),
    )
  })

  it('has no photo section without photos', async () => {
    await renderPage({ ...requestDetailFixture, photos: [], photoCount: 0 })

    expect(screen.queryByRole('region', { name: 'Photos' })).toBeNull()
  })

  it('says when the timeframe depends on other work', async () => {
    await renderPage({ ...requestDetailFixture, timeframeDependsOnOtherWork: true })

    expect(screen.getByText("Dans les 3 mois, dépend d'autres travaux")).toBeTruthy()
  })

  it('shows the notes, with a neutral label for one without author', async () => {
    await renderPage()

    const notes = card('Notes internes').getAllByRole('article')
    expect(notes.map((note) => note.textContent)).toEqual([
      expect.stringMatching(/^Julien Lambert, .*travaille le matin\.$/),
      expect.stringMatching(/^Un membre de l'équipe, .*relevé sur place\.$/),
    ])
  })

  it('refreshes the unread count, once', async () => {
    const { rerender } = await renderPage()
    rerender(
      await RequestPage({
        params: Promise.resolve({ id: 'req-0142' }),
        searchParams: Promise.resolve({}),
      }),
    )

    expect(refresh).toHaveBeenCalledOnce()
  })

  it('shows a not-found view for a missing or foreign request', async () => {
    const { container } = await renderPage(null, 'req-ailleurs')

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Demande introuvable')
    const back = screen.getByRole('link', { name: 'Voir les demandes' })
    expect(back.getAttribute('href')).toBe('/app/demandes')
    expect(refresh).not.toHaveBeenCalled()
    expect((await axe(container)).violations).toEqual([])
  })
})

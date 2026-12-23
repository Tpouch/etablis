import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { projectsFixture, sessionFixture } from '../../../../components/workspace/test-site'
import { getWorkspaceSession, workspaceGet } from '../../../../lib/session'
import ProjectsPage from './page'

vi.mock('../../../../lib/session', () => ({
  CHOOSE_ORGANIZATION_PATH: '/app/entreprise',
  getWorkspaceSession: vi.fn(),
  workspaceGet: vi.fn(),
}))
vi.mock('./actions', () => ({
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  removeProjectPhoto: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await ProjectsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  )
const editorTitle = () => screen.queryByRole('heading', { name: /^(Modifier|Nouvelle)/ })
const [first] = projectsFixture

beforeEach(() => {
  vi.mocked(getWorkspaceSession).mockReset().mockResolvedValue(sessionFixture)
  vi.mocked(workspaceGet).mockReset().mockResolvedValue(projectsFixture)
})

describe('ProjectsPage', () => {
  it('lists every project, drafts included', async () => {
    const { container } = await renderPage()

    expect(screen.getAllByRole('listitem')).toHaveLength(projectsFixture.length)
    expect(screen.getAllByText('Brouillon')).toHaveLength(1)
    expect(screen.getByText(/publiées?, 1 brouillon$/)).toBeTruthy()
    expect(editorTitle()).toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })

  it('edits the project of the URL', async () => {
    const { container } = await renderPage({ projet: first?.id ?? '' })

    expect(editorTitle()?.textContent).toBe(`Modifier ${first?.title ?? ''}`)
    expect(screen.getByRole('link', { current: true }).textContent).toContain(first?.title)
    expect((await axe(container)).violations).toEqual([])
  })

  it('opens an empty editor for a new project', async () => {
    await renderPage({ nouvelle: '1' })

    expect(editorTitle()?.textContent).toBe('Nouvelle réalisation')
  })

  it('shows the list alone for a project it does not have', async () => {
    await renderPage({ projet: 'prj-morel' })

    expect(editorTitle()).toBeNull()
  })

  it('invites to add the first project', async () => {
    vi.mocked(workspaceGet).mockResolvedValue([])
    await renderPage()

    expect(screen.getByText(/Aucune réalisation/)).toBeTruthy()
  })

  it('leads to the choice of a business when none is active', async () => {
    vi.mocked(getWorkspaceSession).mockResolvedValue(null)

    await expect(renderPage()).rejects.toThrow('REDIRECT /app/entreprise')
  })
})

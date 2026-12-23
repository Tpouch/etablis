// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { projectsFixture, sessionFixture } from '../../../../components/workspace/test-site'
import { getWorkspaceSession, workspaceSend } from '../../../../lib/session'
import { createProject, deleteProject, removeProjectPhoto, updateProject } from './actions'

vi.mock('../../../../lib/session', () => ({
  workspaceSend: vi.fn(),
  getWorkspaceSession: vi.fn(),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', async (importActual) => ({
  ...(await importActual<typeof import('next/navigation')>()),
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

const send = vi.mocked(workspaceSend)
const fields = {
  title: 'Bibliothèque',
  category: 'Agencement',
  city: 'Annecy',
  year: 2026,
  description: '',
  published: false,
}
const call = () => send.mock.lastCall?.slice(0, 3)

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getWorkspaceSession).mockResolvedValue(sessionFixture)
  send.mockResolvedValue({ ...projectsFixture[0], id: 'prj-1' })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('createProject', () => {
  it('creates the project, then opens it', async () => {
    await expect(createProject('org-lambert', fields)).rejects.toThrow(
      'REDIRECT /app/realisations?projet=prj-1',
    )
    expect(call()).toEqual(['POST', '/api/app/projects', fields])
  })

  it('writes nothing from a page rendered for another business', async () => {
    expect((await createProject('org-morel', fields)).error).toContain('Une autre entreprise')
    expect(send).not.toHaveBeenCalled()
  })
})

describe('the other writes', () => {
  it('update a project, its id kept within its path segment', async () => {
    await expect(updateProject('../site?x', fields)).resolves.toMatchObject({ error: null })
    expect(call()).toEqual(['PATCH', '/api/app/projects/..%2Fsite%3Fx', fields])
  })

  it('delete a photo', async () => {
    await removeProjectPhoto('prj-1', 'photo-1')
    expect(call()).toEqual(['DELETE', '/api/app/projects/prj-1/photos/photo-1', undefined])
  })

  it('delete a project, then go back to the list', async () => {
    send.mockResolvedValue(undefined)

    await expect(deleteProject('prj-1')).rejects.toThrow('REDIRECT /app/realisations')
    expect(call()).toEqual(['DELETE', '/api/app/projects/prj-1', undefined])
  })
})

it.each([
  ['createProject', () => createProject('org-lambert', { ...fields, title: '' })],
  ['updateProject', () => updateProject('prj-1', { ...fields, title: '' })],
])('%s checks the project before it asks the API', async (_name, write) => {
  expect((await write()).error).toContain('au moins 2')
  expect(send).not.toHaveBeenCalled()
})

it.each([
  ['createProject', () => createProject('org-lambert', fields)],
  ['deleteProject', () => deleteProject('prj-1')],
])('%s stays on the page and says so when the API fails', async (_name, write) => {
  send.mockRejectedValue(new TypeError('fetch failed'))

  expect((await write()).error).toContain('a échoué')
})

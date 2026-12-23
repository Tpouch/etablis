// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sessionFixture, siteEditFixture } from '../../../../components/workspace/test-site'
import { getWorkspaceSession, workspaceSend } from '../../../../lib/session'
import { toDraft } from '../../../../lib/site-draft'
import { removeLogo, saveSite } from './actions'

vi.mock('../../../../lib/session', () => ({
  workspaceSend: vi.fn(),
  getWorkspaceSession: vi.fn(),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const send = vi.mocked(workspaceSend)
const draft = toDraft(siteEditFixture)
const calls = () => send.mock.calls.map(([method, path]) => `${method} ${path}`)

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getWorkspaceSession).mockResolvedValue(sessionFixture)
  send.mockResolvedValue(siteEditFixture)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('saveSite', () => {
  it('sends the settings and the services, each to its route', async () => {
    await expect(saveSite('org-lambert', draft)).resolves.toEqual({
      error: null,
      data: siteEditFixture,
    })

    expect(calls()).toEqual(['PUT /api/app/site', 'PUT /api/app/site/services'])
    expect(send.mock.calls[0]?.[2]).not.toHaveProperty('services')
    expect(Object.keys(send.mock.calls[1]?.[2] as object)).toEqual(['services'])
  })

  it('writes neither half when one is invalid', async () => {
    const services = draft.services.map((service) => ({ ...service, title: '' }))

    expect((await saveSite('org-lambert', { ...draft, services })).error).toContain('au moins 2')
    expect(send).not.toHaveBeenCalled()
  })

  it('stops at the first refusal', async () => {
    send.mockRejectedValue(new TypeError('fetch failed'))

    expect((await saveSite('org-lambert', draft)).error).toContain('a échoué')
    expect(calls()).toEqual(['PUT /api/app/site'])
  })
})

describe('a page rendered for another business', () => {
  it.each([
    ['saveSite', () => saveSite('org-morel', draft)],
    ['removeLogo', () => removeLogo('org-morel')],
  ])('%s writes nothing', async (_name, write) => {
    expect((await write()).error).toContain('Une autre entreprise')
    expect(send).not.toHaveBeenCalled()
  })
})

it('removes the logo', async () => {
  send.mockResolvedValue(undefined)

  await expect(removeLogo('org-lambert')).resolves.toEqual({ error: null, data: undefined })
  expect(calls()).toEqual(['DELETE /api/app/site/logo'])
})

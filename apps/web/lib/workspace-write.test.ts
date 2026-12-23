// @vitest-environment node
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { redirectError, sessionFixture } from '../components/workspace/test-site'
import { ApiError } from './api'
import { getWorkspaceSession, workspaceSend } from './session'
import { otherBusinessError, workspaceWrite } from './workspace-write'
import { OTHER_BUSINESS } from './write-result'

vi.mock('./session', () => ({ workspaceSend: vi.fn(), getWorkspaceSession: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const send = vi.mocked(workspaceSend)
const session = vi.mocked(getWorkspaceSession)
const write = () => workspaceWrite('PUT', '/api/app/site', { a: 1 }, z.string())

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('workspaceWrite', () => {
  it('answers what the API holds and renders the workspace again', async () => {
    send.mockResolvedValue('saved')

    await expect(write()).resolves.toEqual({ error: null, data: 'saved' })
    expect(revalidatePath).toHaveBeenCalledWith('/app', 'layout')
  })

  it.each([
    ['is gone', () => send.mockResolvedValue(null), "n'existe plus"],
    [
      'reaches a limit, in the words of the API',
      () => send.mockRejectedValue(new ApiError(409, { error: 'full', message: 'Déjà 50.' })),
      'Déjà 50.',
    ],
    ['reaches an unnamed limit', () => send.mockRejectedValue(new ApiError(409, {})), 'a échoué'],
    ['fails', () => send.mockRejectedValue(new TypeError('fetch failed')), 'a échoué'],
  ])('says why when the write %s', async (_case, arrange, message) => {
    arrange()

    expect((await write()).error).toContain(message)
    expect(revalidatePath).toHaveBeenCalled()
  })

  it('lets the redirect of an expired session through', async () => {
    send.mockRejectedValue(redirectError)

    await expect(write()).rejects.toBe(redirectError)
  })
})

describe('otherBusinessError', () => {
  it.each([
    ['the same business', sessionFixture, null],
    ['no session, which the write then reports', null, null],
    ['no active business', { ...sessionFixture, activeOrganization: null }, OTHER_BUSINESS],
  ])('with %s', async (_case, current, expected) => {
    session.mockResolvedValue(current)

    await expect(otherBusinessError('org-lambert')).resolves.toBe(expected)
  })

  it('refuses the write of a page rendered for another business', async () => {
    session.mockResolvedValue(sessionFixture)

    await expect(otherBusinessError('org-morel')).resolves.toBe(OTHER_BUSINESS)
  })

  it('refuses the write when it cannot tell', async () => {
    session.mockRejectedValue(new TypeError('fetch failed'))

    await expect(otherBusinessError('org-lambert')).resolves.toContain('a échoué')
  })
})

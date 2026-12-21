// @vitest-environment node
import { requestDetailFixture } from '@etabli/shared/fixtures'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../../../../lib/api'
import { workspaceSend } from '../../../../../lib/session'
import { addNote, changeStatus } from './actions'

vi.mock('../../../../../lib/session', () => ({ workspaceSend: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const send = vi.mocked(workspaceSend)

function form(fields: Record<string, string>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.set(name, value)
  return data
}

const change = (status: string) => changeStatus('req-0142', { error: null }, form({ status }))
const note = (content: string) =>
  addNote('req-0142', { attempt: 2, content: '', error: null }, form({ content }))

beforeEach(() => {
  vi.resetAllMocks()
  send.mockResolvedValue(requestDetailFixture)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('changeStatus', () => {
  it('sends the status and renders the workspace again', async () => {
    await expect(change('in_progress')).resolves.toEqual({ error: null })

    expect(send.mock.lastCall?.slice(0, 3)).toEqual([
      'PATCH',
      '/api/app/requests/req-0142/status',
      { status: 'in_progress' },
    ])
    expect(revalidatePath).toHaveBeenCalledWith('/app', 'layout')
  })

  it('refuses an unknown status without asking the API', async () => {
    await expect(change('archived')).resolves.toEqual({ error: 'Statut inconnu.' })
    expect(send).not.toHaveBeenCalled()
  })

  it('explains a transition the API refuses, and shows the current status again', async () => {
    send.mockRejectedValue(new ApiError(422, { error: 'invalid_transition' }))

    const { error } = await change('won')
    expect(error).toContain('a changé de statut entre-temps')
    expect(revalidatePath).toHaveBeenCalled()
  })

  it('says when the request is gone, or belongs to another business', async () => {
    send.mockResolvedValue(null)

    expect((await change('lost')).error).toContain("n'existe plus")
  })

  it('lets the redirect of an expired session through', async () => {
    const redirect = Object.assign(new Error('NEXT_REDIRECT'), {
      digest: 'NEXT_REDIRECT;push;/app/connexion;307;',
    })
    send.mockRejectedValue(redirect)

    await expect(change('lost')).rejects.toBe(redirect)
  })

  it('keeps a request id within its path segment', async () => {
    await changeStatus('../dashboard?x', { error: null }, form({ status: 'lost' }))

    expect(send.mock.lastCall?.[1]).toBe('/api/app/requests/..%2Fdashboard%3Fx/status')
  })
})

describe('addNote', () => {
  it('sends the trimmed note and empties the field', async () => {
    await expect(note(' Rappeler jeudi ')).resolves.toEqual({
      attempt: 3,
      content: '',
      error: null,
    })
    expect(send.mock.lastCall?.slice(0, 3)).toEqual([
      'POST',
      '/api/app/requests/req-0142/notes',
      { content: 'Rappeler jeudi' },
    ])
  })

  it('counts a line break once, as the field does', async () => {
    const lines = Array.from({ length: 1000 }, () => 'a')

    await expect(note(lines.join('\r\n'))).resolves.toMatchObject({ error: null })
    expect(send.mock.lastCall?.[2]).toEqual({ content: lines.join('\n') })
  })

  it('refuses an empty note without asking the API', async () => {
    await expect(note('   ')).resolves.toEqual({
      attempt: 3,
      content: '   ',
      error: "Écrivez une note avant de l'ajouter.",
    })
    expect(send).not.toHaveBeenCalled()
  })

  it('keeps the note in the field when the API is down', async () => {
    send.mockRejectedValue(new TypeError('fetch failed'))

    await expect(note('Rappeler jeudi')).resolves.toMatchObject({
      content: 'Rappeler jeudi',
      error: "L'enregistrement a échoué. Réessayez dans un instant.",
    })
  })
})

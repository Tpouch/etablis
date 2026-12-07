import { describe, expect, it, vi } from 'vitest'
import { MailpitArchive } from './mailpit-archive'

const API = 'http://mailpit.test:8025'

function stubFetch(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(
      typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status }),
    ),
  )
}

const message = {
  ID: 'msg-1',
  Subject: 'Votre demande DEV-2026-0001',
  To: [{ Name: '', Address: 'demo-ab2c7d@demo.etabli.invalid' }],
  Date: '2026-12-07T10:00:00Z',
  Tags: ['demo-ab2c7d'],
  Text: 'Bonjour C•••••,\n\nnous avons   bien reçu votre demande.',
  HTML: '<p>Bonjour C•••••</p>',
}

describe('MailpitArchive', () => {
  it('lists the messages carrying a tag', async () => {
    const fetch = stubFetch({
      messages: [
        {
          ID: 'msg-1',
          Subject: 'Votre demande',
          To: [{ Name: '', Address: 'demo-ab2c7d@demo.etabli.invalid' }],
          Created: '2026-12-07T10:00:00Z',
          Snippet: 'Bonjour C•••••',
          Tags: ['demo-ab2c7d'],
        },
        {
          ID: 'msg-2',
          Subject: 'Autre instance',
          To: [],
          Created: '2026-12-07T10:00:00Z',
          Snippet: '',
          Tags: ['demo-zzzzzz'],
        },
      ],
    })

    const mails = await new MailpitArchive(API, fetch).list('demo-ab2c7d')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/search?query=tag%3Ademo-ab2c7d`, {
      method: 'GET',
    })
    expect(mails).toEqual([
      {
        id: 'msg-1',
        subject: 'Votre demande',
        to: 'demo-ab2c7d@demo.etabli.invalid',
        receivedAt: '2026-12-07T10:00:00Z',
        snippet: 'Bonjour C•••••',
      },
    ])
  })

  it('returns a message that carries the tag', async () => {
    const fetch = stubFetch(message)

    const mail = await new MailpitArchive(API, fetch).get('demo-ab2c7d', 'msg-1')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/message/msg-1`, { method: 'GET' })
    expect(mail).toEqual({
      id: 'msg-1',
      subject: 'Votre demande DEV-2026-0001',
      to: 'demo-ab2c7d@demo.etabli.invalid',
      receivedAt: '2026-12-07T10:00:00Z',
      snippet: 'Bonjour C•••••, nous avons bien reçu votre demande.',
      text: message.Text,
      html: message.HTML,
    })
  })

  it('returns null when the message lacks the tag', async () => {
    const fetch = stubFetch({ ...message, Tags: ['demo-zzzzzz'] })

    expect(await new MailpitArchive(API, fetch).get('demo-ab2c7d', 'msg-1')).toBeNull()
  })

  it('returns null for an unknown message', async () => {
    const fetch = stubFetch('message not found', 404)

    expect(await new MailpitArchive(API, fetch).get('demo-ab2c7d', 'nope')).toBeNull()
  })

  it('escapes the message id in the URL', async () => {
    const fetch = stubFetch('message not found', 404)

    await new MailpitArchive(API, fetch).get('demo-ab2c7d', '../search?query=x')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/message/..%2Fsearch%3Fquery%3Dx`, {
      method: 'GET',
    })
  })

  it('deletes every message carrying a tag', async () => {
    const fetch = stubFetch('ok')

    await new MailpitArchive(API, fetch).deleteByTag('demo-ab2c7d')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/search?query=tag%3Ademo-ab2c7d`, {
      method: 'DELETE',
    })
  })

  it('refuses a tag that would widen the search', async () => {
    const fetch = stubFetch('ok')
    const archive = new MailpitArchive(API, fetch)

    await expect(archive.deleteByTag('')).rejects.toThrow(/tag/)
    await expect(archive.deleteByTag('demo-a is:read')).rejects.toThrow(/tag/)
    await expect(archive.list('demo-a OR x')).rejects.toThrow(/tag/)
    await expect(archive.get('"', 'msg-1')).rejects.toThrow(/tag/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('throws when Mailpit answers with an error', async () => {
    const archive = new MailpitArchive(API, stubFetch('boom', 500))

    await expect(archive.list('demo-ab2c7d')).rejects.toThrow(/500/)
    await expect(archive.get('demo-ab2c7d', 'msg-1')).rejects.toThrow(/500/)
    await expect(archive.deleteByTag('demo-ab2c7d')).rejects.toThrow(/500/)
  })
})

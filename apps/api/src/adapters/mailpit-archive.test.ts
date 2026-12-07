import { demoMailSchema, demoMailSummarySchema } from '@etabli/shared/demo'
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

const from = { Name: 'Menuiserie Lambert', Address: 'no-reply@etabli.devgoblin.fr' }
const to = [{ Name: '', Address: 'demo-ab2c7d@demo.etabli.invalid' }]

const message = {
  ID: 'msg-1',
  Subject: 'Votre demande DEV-2026-0001',
  From: from,
  To: to,
  // Mailpit writes RFC 3339 with nanoseconds, and the offset of the sender's date.
  Date: '2026-12-07T11:00:00.123456789+01:00',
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
          From: from,
          To: to,
          Created: '2026-12-07T10:00:00.5Z',
          Snippet: 'Bonjour C•••••',
          Tags: ['demo-ab2c7d'],
        },
        {
          ID: 'msg-2',
          Subject: 'Autre instance',
          From: null,
          To: null,
          Created: '2026-12-07T10:00:00Z',
          Snippet: '',
          Tags: ['demo-zzzzzz'],
        },
      ],
    })

    const mails = await new MailpitArchive(API, fetch).list('demo-ab2c7d')

    // Newest first, and well over what a demo mailbox holds (Mailpit's default is 50).
    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/search?query=tag%3Ademo-ab2c7d&limit=200`, {
      method: 'GET',
      signal: expect.any(AbortSignal) as AbortSignal,
    })
    expect(mails).toEqual([
      {
        id: 'msg-1',
        from: { name: 'Menuiserie Lambert', address: 'no-reply@etabli.devgoblin.fr' },
        to: [{ name: '', address: 'demo-ab2c7d@demo.etabli.invalid' }],
        subject: 'Votre demande',
        snippet: 'Bonjour C•••••',
        createdAt: '2026-12-07T10:00:00.500Z',
      },
    ])
    expect(demoMailSummarySchema.array().parse(mails)).toEqual(mails)
  })

  it('maps a message without sender or recipients to empty mailboxes', async () => {
    const fetch = stubFetch({
      messages: [{ ...message, Snippet: '', Created: message.Date, From: null, To: null }],
    })

    const [mail] = await new MailpitArchive(API, fetch).list('demo-ab2c7d')

    expect(mail).toMatchObject({ from: { name: '', address: '' }, to: [] })
    expect(demoMailSummarySchema.parse(mail)).toEqual(mail)
  })

  it('returns a message that carries the tag', async () => {
    const fetch = stubFetch(message)

    const mail = await new MailpitArchive(API, fetch).get('demo-ab2c7d', 'msg-1')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/message/msg-1`, {
      method: 'GET',
      signal: expect.any(AbortSignal) as AbortSignal,
    })
    expect(mail).toEqual({
      id: 'msg-1',
      from: { name: 'Menuiserie Lambert', address: 'no-reply@etabli.devgoblin.fr' },
      to: [{ name: '', address: 'demo-ab2c7d@demo.etabli.invalid' }],
      subject: 'Votre demande DEV-2026-0001',
      snippet: 'Bonjour C•••••, nous avons bien reçu votre demande.',
      createdAt: '2026-12-07T10:00:00.123Z',
      text: message.Text,
      html: message.HTML,
    })
    expect(demoMailSchema.parse(mail)).toEqual(mail)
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
      signal: expect.any(AbortSignal) as AbortSignal,
    })
  })

  it('deletes every message carrying a tag', async () => {
    const fetch = stubFetch('ok')

    await new MailpitArchive(API, fetch).deleteByTag('demo-ab2c7d')

    expect(fetch).toHaveBeenCalledWith(`${API}/api/v1/search?query=tag%3Ademo-ab2c7d`, {
      method: 'DELETE',
      signal: expect.any(AbortSignal) as AbortSignal,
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

  it('gives up on a request after 5 seconds', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    const fetch = stubFetch('ok')

    await new MailpitArchive(API, fetch).deleteByTag('demo-ab2c7d')

    expect(timeout).toHaveBeenCalledWith(5000)
    expect(fetch.mock.calls[0]?.[1]?.signal).toBe(timeout.mock.results[0]?.value)
    timeout.mockRestore()
  })

  it('throws when Mailpit answers with an error', async () => {
    const archive = new MailpitArchive(API, stubFetch('boom', 500))

    await expect(archive.list('demo-ab2c7d')).rejects.toThrow(/500/)
    await expect(archive.get('demo-ab2c7d', 'msg-1')).rejects.toThrow(/500/)
    await expect(archive.deleteByTag('demo-ab2c7d')).rejects.toThrow(/500/)
  })
})

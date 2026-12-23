import type { QuoteRequestCreate } from '@etabli/shared/quote-request'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { submitQuote } from './submit-quote'

const DRAFT: QuoteRequestCreate = {
  serviceId: null,
  workType: 'Autre projet',
  description: 'Un dressing sous pente pour la chambre.',
  commune: 'Seynod',
  budget: 'unknown',
  timeframe: 'no_date',
  timeframeDependsOnOtherWork: false,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'any',
  consent: true,
}

function answer(status: number, body: unknown = {}) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('submitQuote', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts the payload and the photos to the showcase host, and returns the reference', async () => {
    const fetchMock = answer(201, { reference: 'DEV-2026-0142' })
    const photos = [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')]

    expect(await submitQuote('menuiserie-lambert--k7f3q', DRAFT, photos)).toEqual({
      ok: true,
      reference: 'DEV-2026-0142',
    })
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/public/sites/menuiserie-lambert--k7f3q/quote-requests')
    expect(init?.method).toBe('POST')
    const body = init?.body as FormData
    expect(JSON.parse(body.get('payload') as string)).toEqual(DRAFT)
    expect(body.getAll('photos').map((photo) => (photo as File).name)).toEqual(['a.jpg', 'b.jpg'])
  })

  it.each([
    [404, /n'est plus en ligne/],
    [409, /Ce site est un modèle/],
    [413, /5 photos au plus, de 8\u00A0Mo/],
    [415, /JPG, PNG ou WebP/],
    [429, /^Trop de demandes envoyées\. Réessayez dans quelques minutes\.$/],
    [500, /L'envoi a échoué/],
  ])('explains a %i in French', async (status, message) => {
    answer(status, { error: 'x', message: 'In English' })

    expect(await submitQuote('lambert', DRAFT, [])).toEqual({
      ok: false,
      message: expect.stringMatching(message) as string,
    })
  })

  it('repeats the first reason of a refused request, and what it is about', async () => {
    const message = 'Choisissez un type de travaux proposé par cette entreprise.'
    answer(400, { error: 'invalid_request', issues: [{ path: ['serviceId'], message }] })
    expect(await submitQuote('lambert', DRAFT, [])).toEqual({
      ok: false,
      message,
      path: ['serviceId'],
    })

    answer(400)
    expect(await submitQuote('lambert', DRAFT, [])).toEqual({
      ok: false,
      message: expect.stringMatching(/est refusée/) as string,
    })
  })

  it('does not take an unreadable answer for a success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 201 })))

    expect((await submitQuote('lambert', DRAFT, [])).ok).toBe(false)
  })

  it('says so when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    expect(await submitQuote('lambert', DRAFT, [])).toEqual({
      ok: false,
      message: expect.stringMatching(/vérifiez votre connexion/) as string,
    })
  })
})

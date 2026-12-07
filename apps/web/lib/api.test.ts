// @vitest-environment node
// The client runs on the server here: in a browser it keeps paths relative.
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { z, ZodError } from 'zod'

import { ApiError, apiGet, apiSend, ForbiddenOriginError } from './api'

const siteSchema = z.object({ slug: z.string() })

const WEB_ORIGIN = 'https://etabli.devgoblin.fr'

// The headers of the visitor's request, as `headers()` gives them on the server.
const incoming = vi.hoisted(() => ({ headers: new Headers() }))
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(incoming.headers) }))

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let fetchMock: Mock<typeof fetch>

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('PUBLIC_ORIGIN', WEB_ORIGIN)
  incoming.headers = new Headers({ origin: WEB_ORIGIN })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function lastCall(): [string, RequestInit] {
  const call = fetchMock.mock.lastCall
  if (call === undefined) throw new Error('fetch was not called')
  const [input, init] = call
  return [input instanceof Request ? input.url : input.toString(), init ?? {}]
}

describe('apiGet', () => {
  it('parses a 2xx body with the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'menuiserie-lambert' }))

    await expect(apiGet('/api/public/sites/menuiserie-lambert', siteSchema)).resolves.toEqual({
      slug: 'menuiserie-lambert',
    })
  })

  it('returns null on 404', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Introuvable' }))

    await expect(apiGet('/api/public/sites/inconnu', siteSchema)).resolves.toBeNull()
  })

  it('returns null on 404 without waiting for the body to be released', async () => {
    // A branch of a tee, as with Next.js fetch caching: cancelling it alone never settles.
    const [body] = new ReadableStream({ start() {} }).tee()
    fetchMock.mockResolvedValue(new Response(body, { status: 404 }))

    await expect(apiGet('/api/public/sites/inconnu', siteSchema)).resolves.toBeNull()
  })

  it('throws an ApiError with the status and body on a 500', async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { message: 'Erreur' }))

    const error = await apiGet('/api/public/sites/a', siteSchema).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 500, body: { message: 'Erreur' } })
  })

  it('reads the issues of an invalid request', async () => {
    const issues = [{ path: ['commune'], message: 'Indiquez la commune des travaux.' }]
    const body = { error: 'invalid_request', issues }
    fetchMock.mockResolvedValue(jsonResponse(400, body))

    const error = await apiGet('/api/public/sites/a', siteSchema).catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 400, body, issues })
  })

  it.each([
    ['another error', { error: 'bad_origin' }],
    ['a body off the contract', { code: 'INVALID_EMAIL', message: 'Invalid email' }],
  ])('has no issues for %s', async (_label, body) => {
    fetchMock.mockResolvedValue(jsonResponse(403, body))

    const error = await apiGet('/api/public/sites/a', siteSchema).catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 403, body, issues: [] })
  })

  it('throws when the body fails the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 42 }))

    await expect(apiGet('/api/public/sites/a', siteSchema)).rejects.toBeInstanceOf(ZodError)
  })

  it('calls the internal API URL and passes the cache options through', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'a' }))

    await apiGet('/api/public/sites/a', siteSchema, {
      next: { tags: ['site:a'], revalidate: 3600 },
    })

    const [url, init] = lastCall()
    expect(url).toBe('http://api:4000/api/public/sites/a')
    expect(init.method).toBe('GET')
    expect(init).toMatchObject({ next: { tags: ['site:a'], revalidate: 3600 } })
    expect(new Headers(init.headers).get('accept')).toBe('application/json')
  })

  it('ignores a trailing slash on the internal API URL, as next.config.ts does', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000/')
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'a' }))

    await apiGet('/api/public/sites/a', siteSchema)

    expect(lastCall()[0]).toBe('http://api:4000/api/public/sites/a')
  })

  it('reads whatever the origin of the visitor', async () => {
    incoming.headers = new Headers({ origin: 'https://menuiserie-lambert.etabli.devgoblin.fr' })
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'a' }))

    await expect(apiGet('/api/public/sites/a', siteSchema)).resolves.toEqual({ slug: 'a' })
    expect(new Headers(lastCall()[1].headers).has('origin')).toBe(false)
  })

  it('defaults to the local API', async () => {
    vi.stubEnv('API_INTERNAL_URL', undefined)
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'a' }))

    await apiGet('/api/public/sites/a', siteSchema)

    expect(lastCall()[0]).toBe('http://localhost:4000/api/public/sites/a')
  })

  it('keeps the path relative in a browser, where the web origin proxies /api', async () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('location', { origin: 'https://menuiserie-lambert.etabli.devgoblin.fr' })
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'a' }))

    await apiGet('/api/public/sites/a?preview=1', siteSchema)

    expect(lastCall()[0]).toBe('/api/public/sites/a?preview=1')
  })

  it.each([
    '@evil.com/x',
    '../../x',
    '//evil.com/api/x',
    'https://evil.com/api/x',
    '/api/../../x',
    '/api/%2e%2e/admin',
    '/health',
  ])('refuses %j, which would leave the API', async (path) => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    await expect(apiGet(path, siteSchema)).rejects.toThrow(/\/api\//)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('apiSend', () => {
  it('sends a JSON body with the method and parses the answer', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { slug: 'b' }))

    await expect(
      apiSend('POST', '/api/workspace/notes', { body: 'Rappeler lundi' }, siteSchema, {
        headers: { cookie: 'session=1' },
      }),
    ).resolves.toEqual({ slug: 'b' })

    const [, init] = lastCall()
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ body: 'Rappeler lundi' }))
    const headers = new Headers(init.headers)
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('cookie')).toBe('session=1')
  })

  it("relays the visitor's origin when it is the web origin", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'b' }))

    await apiSend('POST', '/api/app/notes', {}, siteSchema, {
      headers: { origin: 'https://menuiserie-lambert.etabli.devgoblin.fr' },
    })

    expect(new Headers(lastCall()[1].headers).get('origin')).toBe(WEB_ORIGIN)
  })

  it.each([
    ['a showcase page', { origin: 'https://menuiserie-lambert.etabli.devgoblin.fr' }],
    ['no origin', {}],
  ])('refuses a write from %s before calling the API', async (_label, headers) => {
    incoming.headers = new Headers(headers)

    // Even when the caller claims the web origin: only the visitor's request counts.
    const error = await apiSend('POST', '/api/app/notes', {}, siteSchema, {
      headers: { origin: WEB_ORIGIN },
    }).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ForbiddenOriginError)
    expect(error).toMatchObject({ status: 403, body: { error: 'bad_origin' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("forwards the visitor's address given by the caller", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'b' }))

    await apiSend('POST', '/api/app/notes', {}, siteSchema, {
      headers: { 'x-forwarded-for': '203.0.113.7' },
    })

    expect(new Headers(lastCall()[1].headers).get('x-forwarded-for')).toBe('203.0.113.7')
  })

  it('leaves the origin to the browser', async () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('location', { origin: WEB_ORIGIN })
    fetchMock.mockResolvedValue(jsonResponse(200, { slug: 'b' }))

    await apiSend('POST', '/api/app/notes', {}, siteSchema)

    expect(new Headers(lastCall()[1].headers).has('origin')).toBe(false)
  })

  it('accepts an empty 204 answer when the schema allows it', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(
      apiSend('DELETE', '/api/workspace/projects/1', undefined, z.undefined()),
    ).resolves.toBeUndefined()
    expect(lastCall()[1].body).toBeUndefined()
  })

  it('returns null on 404 and throws an ApiError on other failures', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(404, {}))
    await expect(apiSend('PATCH', '/api/x', {}, siteSchema)).resolves.toBeNull()

    fetchMock.mockResolvedValueOnce(new Response('Bad gateway', { status: 502 }))
    await expect(apiSend('PATCH', '/api/x', {}, siteSchema)).rejects.toMatchObject({
      status: 502,
      body: 'Bad gateway',
    })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearSiteLookupCache, lookUpSite } from './site-lookup'

const fetchMock = vi.fn<typeof fetch>()

function answer(status: number, headers?: Record<string, string>): Response {
  return new Response(null, { status, headers })
}

describe('lookUpSite', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')
    vi.stubGlobal('fetch', fetchMock)
    clearSiteLookupCache()
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('asks the API with a HEAD request on the public site view, for the visitor', async () => {
    fetchMock.mockResolvedValue(answer(200))

    await expect(lookUpSite('menuiserie-lambert--k7x2mp', '203.0.113.7')).resolves.toEqual({
      kind: 'found',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api:4000/api/public/sites/menuiserie-lambert--k7x2mp',
      { method: 'HEAD', cache: 'no-store', headers: { 'x-forwarded-for': '203.0.113.7' } },
    )
  })

  it('says a slug the API does not know is missing', async () => {
    fetchMock.mockResolvedValue(answer(404))

    await expect(lookUpSite('inconnu', null)).resolves.toEqual({ kind: 'missing' })
  })

  it('remembers an existing site for a minute', async () => {
    fetchMock.mockResolvedValue(answer(200))

    await lookUpSite('menuiserie-lambert', null)
    vi.advanceTimersByTime(59_000)
    await lookUpSite('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(2_000)
    await lookUpSite('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('remembers an unknown slug for ten seconds only, so a new demo shows up fast', async () => {
    fetchMock.mockResolvedValue(answer(404))

    await lookUpSite('inconnu', null)
    await lookUpSite('inconnu', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(11_000)
    await lookUpSite('inconnu', null)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps at most 1000 slugs, dropping the oldest', async () => {
    fetchMock.mockResolvedValue(answer(404))

    for (let i = 0; i <= 1000; i++) await lookUpSite(`inconnu-${String(i)}`, null)
    fetchMock.mockClear()

    await lookUpSite('inconnu-1000', null)
    expect(fetchMock).not.toHaveBeenCalled()
    await lookUpSite('inconnu-0', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("is unavailable when the visitor hit the API's rate limit, for as long as the API says", async () => {
    fetchMock.mockResolvedValue(answer(429, { 'retry-after': '42' }))

    await expect(lookUpSite('menuiserie-lambert', '203.0.113.7')).resolves.toEqual({
      kind: 'unavailable',
      retryAfterSeconds: 42,
    })
  })

  it.each([500, 502, 503])(
    'is unavailable for a minute when the API answers %i',
    async (status) => {
      fetchMock.mockResolvedValue(answer(status))

      await expect(lookUpSite('menuiserie-lambert', null)).resolves.toEqual({
        kind: 'unavailable',
        retryAfterSeconds: 60,
      })
    },
  )

  it.each(['', 'soon', '-1', '1.5', 'Wed, 21 Oct 2026 07:28:00 GMT'])(
    'falls back to a minute when the API sends Retry-After %j',
    async (value) => {
      fetchMock.mockResolvedValue(answer(429, { 'retry-after': value }))

      await expect(lookUpSite('menuiserie-lambert', null)).resolves.toMatchObject({
        retryAfterSeconds: 60,
      })
    },
  )

  it('remembers nothing when the API is unavailable: the limit is per visitor', async () => {
    fetchMock.mockResolvedValueOnce(answer(429)).mockResolvedValueOnce(answer(200))

    await lookUpSite('menuiserie-lambert', '203.0.113.7')
    await expect(lookUpSite('menuiserie-lambert', '198.51.100.4')).resolves.toEqual({
      kind: 'found',
    })
  })

  it('lets the page render when the API cannot be reached, and asks again after five seconds', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'))

    await expect(lookUpSite('menuiserie-lambert', null)).resolves.toEqual({ kind: 'found' })
    vi.advanceTimersByTime(4_000)
    await lookUpSite('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(2_000)
    await lookUpSite('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearSiteExistsCache, siteExists } from './site-exists'

const fetchMock = vi.fn<typeof fetch>()

function answer(status: number): Response {
  return new Response(null, { status })
}

describe('siteExists', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')
    vi.stubGlobal('fetch', fetchMock)
    clearSiteExistsCache()
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('asks the API with a HEAD request on the public site view, for the visitor', async () => {
    fetchMock.mockResolvedValue(answer(200))

    await expect(siteExists('menuiserie-lambert--k7x2mp', '203.0.113.7')).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api:4000/api/public/sites/menuiserie-lambert--k7x2mp',
      { method: 'HEAD', cache: 'no-store', headers: { 'x-forwarded-for': '203.0.113.7' } },
    )
  })

  it('says a slug the API does not know does not exist', async () => {
    fetchMock.mockResolvedValue(answer(404))

    await expect(siteExists('inconnu', null)).resolves.toBe(false)
  })

  it('remembers an existing site for a minute', async () => {
    fetchMock.mockResolvedValue(answer(200))

    await siteExists('menuiserie-lambert', null)
    vi.advanceTimersByTime(59_000)
    await siteExists('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(2_000)
    await siteExists('menuiserie-lambert', null)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('remembers an unknown slug for ten seconds only, so a new demo shows up fast', async () => {
    fetchMock.mockResolvedValue(answer(404))

    await siteExists('inconnu', null)
    await siteExists('inconnu', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(11_000)
    await siteExists('inconnu', null)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps at most 1000 slugs, dropping the oldest', async () => {
    fetchMock.mockResolvedValue(answer(404))

    for (let i = 0; i <= 1000; i++) await siteExists(`inconnu-${String(i)}`, null)
    fetchMock.mockClear()

    await siteExists('inconnu-1000', null)
    expect(fetchMock).not.toHaveBeenCalled()
    await siteExists('inconnu-0', null)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('lets the page render, and remembers nothing, when the API fails', async () => {
    fetchMock.mockResolvedValueOnce(answer(503)).mockRejectedValueOnce(new Error('down'))

    await expect(siteExists('menuiserie-lambert', null)).resolves.toBe(true)
    await expect(siteExists('menuiserie-lambert', null)).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

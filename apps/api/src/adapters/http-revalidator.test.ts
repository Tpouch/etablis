import { siteTag } from '@etabli/shared/revalidate'
import { describe, expect, it, vi } from 'vitest'
import { HttpRevalidator } from './http-revalidator'

const WEB = 'http://web.test:3000'
const SECRET = 's'.repeat(32)

function setup(respond: () => Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(respond)
  return { fetch, revalidator: new HttpRevalidator(WEB, SECRET, fetch) }
}

describe('HttpRevalidator', () => {
  it('posts the tags with the shared secret', async () => {
    const { fetch, revalidator } = setup(() =>
      Promise.resolve(Response.json({ revalidated: [] }, { status: 200 })),
    )
    const tags = [siteTag('menuiserie-lambert'), siteTag('morel-paysage')]

    await expect(revalidator.revalidate(tags)).resolves.toBeUndefined()

    expect(fetch).toHaveBeenCalledOnce()
    const [url, init] = fetch.mock.calls[0] ?? []
    expect(url).toBe(`${WEB}/internal/revalidate`)
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'x-revalidate-secret': SECRET,
    })
    expect(init?.body).toBe(JSON.stringify({ tags }))
  })

  it.each([500, 401])('throws on a %i answer, with its status', async (status) => {
    const { revalidator } = setup(() => Promise.resolve(new Response('boom', { status })))

    await expect(revalidator.revalidate([siteTag('a')])).rejects.toThrow(
      `Cache revalidation failed with status ${String(status)}`,
    )
  })

  it('throws on a network error, keeping it as the cause', async () => {
    const error = new TypeError('fetch failed')
    const { revalidator } = setup(() => Promise.reject(error))

    await expect(revalidator.revalidate([siteTag('a')])).rejects.toMatchObject({
      message: 'Cache revalidation failed',
      cause: error,
    })
  })

  it('skips the call when there is nothing to revalidate', async () => {
    const { fetch, revalidator } = setup(() => Promise.resolve(new Response(null)))

    await revalidator.revalidate([])

    expect(fetch).not.toHaveBeenCalled()
  })
})

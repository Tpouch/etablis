import { describe, expect, it, vi } from 'vitest'
import { HttpRevalidator } from './http-revalidator'

const WEB = 'http://web.test:3000'
const SECRET = 's'.repeat(32)

function setup(respond: () => Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(respond)
  const logger = { warn: vi.fn() }
  return { fetch, logger, revalidator: new HttpRevalidator(WEB, SECRET, logger, fetch) }
}

describe('HttpRevalidator', () => {
  it('posts the tags with the shared secret', async () => {
    const { fetch, logger, revalidator } = setup(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    )

    await revalidator.revalidate(['site:menuiserie-lambert', 'site:morel-paysage'])

    expect(fetch).toHaveBeenCalledOnce()
    const [url, init] = fetch.mock.calls[0] ?? []
    expect(url).toBe(`${WEB}/internal/revalidate`)
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'x-revalidate-secret': SECRET,
    })
    expect(init?.body).toBe(
      JSON.stringify({ tags: ['site:menuiserie-lambert', 'site:morel-paysage'] }),
    )
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('logs and swallows an error status', async () => {
    const { logger, revalidator } = setup(() =>
      Promise.resolve(new Response('boom', { status: 500 })),
    )

    await expect(revalidator.revalidate(['site:a'])).resolves.toBeUndefined()

    expect(logger.warn).toHaveBeenCalledWith(
      { tags: ['site:a'], status: 500 },
      'Cache revalidation failed',
    )
  })

  it('logs and swallows a network error', async () => {
    const error = new TypeError('fetch failed')
    const { logger, revalidator } = setup(() => Promise.reject(error))

    await expect(revalidator.revalidate(['site:a'])).resolves.toBeUndefined()

    expect(logger.warn).toHaveBeenCalledWith(
      { tags: ['site:a'], err: error },
      'Cache revalidation failed',
    )
  })

  it('skips the call when there is nothing to revalidate', async () => {
    const { fetch, revalidator } = setup(() => Promise.resolve(new Response(null)))

    await revalidator.revalidate([])

    expect(fetch).not.toHaveBeenCalled()
  })
})

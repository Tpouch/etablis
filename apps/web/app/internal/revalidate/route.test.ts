import { revalidateTag } from 'next/cache'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from './route'

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }))

const SECRET = 's'.repeat(40)

function post(body: unknown, secret?: string): Request {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (secret !== undefined) headers.set('x-revalidate-secret', secret)
  return new Request('http://web:3000/internal/revalidate', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('POST /internal/revalidate', () => {
  beforeEach(() => {
    vi.stubEnv('REVALIDATE_SECRET', SECRET)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.mocked(revalidateTag).mockClear()
  })

  it.each([
    ['a wrong secret', 'x'.repeat(40)],
    ['a secret of another length', 'short'],
    ['no secret', undefined],
  ])('refuses %s', async (_label, secret) => {
    const response = await POST(post({ tags: ['site:a'] }, secret))

    expect(response.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('refuses every caller when the web server has no secret', async () => {
    vi.stubEnv('REVALIDATE_SECRET', '')

    const response = await POST(post({ tags: ['site:a'] }, ''))

    expect(response.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('expires each tag at once', async () => {
    const response = await POST(post({ tags: ['site:a', 'site:b'] }, SECRET))

    expect(response.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledTimes(2)
    expect(revalidateTag).toHaveBeenCalledWith('site:a', { expire: 0 })
    expect(revalidateTag).toHaveBeenCalledWith('site:b', { expire: 0 })
  })

  it.each([
    ['a body that is not JSON', 'nope'],
    ['no tags', {}],
    ['a tag that is not a string', { tags: [1] }],
  ])('answers 400 to %s', async (_label, body) => {
    const response = await POST(post(body, SECRET))

    expect(response.status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})

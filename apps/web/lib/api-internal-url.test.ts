// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiInternalUrl } from './api-internal-url'

describe('apiInternalUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads API_INTERNAL_URL and drops a trailing slash', () => {
    vi.stubEnv('API_INTERNAL_URL', ' http://api:4000/ ')

    expect(apiInternalUrl(true)).toBe('http://api:4000')
  })

  it('falls back to the local API when it is not required', () => {
    vi.stubEnv('API_INTERNAL_URL', undefined)

    expect(apiInternalUrl(false)).toBe('http://localhost:4000')
  })

  it.each([undefined, ''])('throws when it is required and API_INTERNAL_URL is %j', (value) => {
    vi.stubEnv('API_INTERNAL_URL', value)

    expect(() => apiInternalUrl(true)).toThrow(/API_INTERNAL_URL.*next typegen.*pnpm env:init/s)
  })

  it('is required in production by default', () => {
    vi.stubEnv('API_INTERNAL_URL', undefined)
    vi.stubEnv('NODE_ENV', 'production')

    expect(() => apiInternalUrl()).toThrow(/API_INTERNAL_URL/)
  })

  it('is optional outside production by default', () => {
    vi.stubEnv('API_INTERNAL_URL', undefined)
    vi.stubEnv('NODE_ENV', 'development')

    expect(apiInternalUrl()).toBe('http://localhost:4000')
  })
})

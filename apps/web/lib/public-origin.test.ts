// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { publicOrigin } from './public-origin'

describe('publicOrigin', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads the origin of PUBLIC_ORIGIN', () => {
    vi.stubEnv('PUBLIC_ORIGIN', ' https://etabli.devgoblin.fr/ ')

    expect(publicOrigin(true)).toBe('https://etabli.devgoblin.fr')
  })

  it('falls back to the local web origin when it is not required', () => {
    vi.stubEnv('PUBLIC_ORIGIN', undefined)

    expect(publicOrigin(false)).toBe('http://localhost:3000')
  })

  it.each([undefined, ''])('throws when it is required and PUBLIC_ORIGIN is %j', (value) => {
    vi.stubEnv('PUBLIC_ORIGIN', value)

    expect(() => publicOrigin(true)).toThrow(/PUBLIC_ORIGIN/)
  })

  it('is required in production by default', () => {
    vi.stubEnv('PUBLIC_ORIGIN', undefined)
    vi.stubEnv('NODE_ENV', 'production')

    expect(() => publicOrigin()).toThrow(/PUBLIC_ORIGIN/)
  })

  it('is optional outside production by default', () => {
    vi.stubEnv('PUBLIC_ORIGIN', undefined)
    vi.stubEnv('NODE_ENV', 'development')

    expect(publicOrigin()).toBe('http://localhost:3000')
  })
})

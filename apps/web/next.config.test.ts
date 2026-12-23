// @vitest-environment node
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants'
import { fileURLToPath } from 'node:url'
import { MAX_PHOTO_BYTES, MAX_QUOTE_PHOTOS } from '@etabli/shared/quote-request'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BAIT_PATH } from './components/product/links'
import { securityHeaders } from './security-headers'

// Spied before the config is imported, so the developer's own .env stays out of the tests.
const loadEnvFile = vi.hoisted(() =>
  vi.spyOn(process, 'loadEnvFile').mockImplementation(() => undefined),
)

const { default: nextConfig } = await import('./next.config')
// Vitest clears mocks before each test: keep the calls made while importing the config.
const envFilesLoaded = loadEnvFile.mock.calls.map(([path]) => path)

async function apiRewrite(phase: string) {
  const rewrites = await nextConfig(phase).rewrites?.()
  return Array.isArray(rewrites) ? rewrites[0] : rewrites
}

describe('next config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads the root .env', () => {
    expect(envFilesLoaded).toEqual([fileURLToPath(new URL('../../.env', import.meta.url))])
  })

  it('rewrites /api to API_INTERNAL_URL', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    expect(await apiRewrite(PHASE_PRODUCTION_BUILD)).toEqual({
      source: '/api/:path*',
      destination: 'http://api:4000/api/:path*',
    })
  })

  it('sends the hidden link of the footer to the teapot, for now only', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    expect(await nextConfig(PHASE_PRODUCTION_BUILD).redirects?.()).toEqual([
      { source: BAIT_PATH, destination: '/cafe', permanent: false },
    ])
  })

  it('drops a trailing slash from API_INTERNAL_URL', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000/')

    expect(await apiRewrite(PHASE_PRODUCTION_BUILD)).toMatchObject({
      destination: 'http://api:4000/api/:path*',
    })
  })

  it.each([undefined, ''])('fails the production build when API_INTERNAL_URL is %j', (value) => {
    vi.stubEnv('API_INTERNAL_URL', value)

    // `next typegen` (pnpm typecheck) loads the config in the build phase too.
    expect(() => nextConfig(PHASE_PRODUCTION_BUILD)).toThrow(
      /API_INTERNAL_URL.*next typegen.*pnpm env:init/s,
    )
  })

  it('builds a standalone server for the container image', () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    expect(nextConfig(PHASE_PRODUCTION_BUILD).output).toBe('standalone')
  })

  it('falls back to the local API in development', async () => {
    vi.stubEnv('API_INTERNAL_URL', undefined)

    expect(await apiRewrite(PHASE_DEVELOPMENT_SERVER)).toMatchObject({
      destination: 'http://localhost:4000/api/:path*',
    })
  })

  it.each([
    [PHASE_PRODUCTION_BUILD, true],
    [PHASE_DEVELOPMENT_SERVER, false],
  ])('sends the security headers on every path (%s)', async (phase, isProd) => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    expect(await nextConfig(phase).headers?.()).toEqual([
      { source: '/:path*', headers: securityHeaders({ isProd }) },
    ])
  })

  it('lets the proxy pass on a quote request with its five largest photos, whole', () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    const limit = nextConfig(PHASE_PRODUCTION_BUILD).experimental?.proxyClientMaxBodySize
    expect(limit).toBeGreaterThan(MAX_QUOTE_PHOTOS * MAX_PHOTO_BYTES)
  })
})

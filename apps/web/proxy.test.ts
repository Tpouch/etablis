import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { lookUpSite } from './lib/site-lookup'
import { config, proxy, SITE_PAGES } from './proxy'

vi.mock('./lib/site-lookup', () => ({ lookUpSite: vi.fn() }))

function requestFor(host: string, path: string): NextRequest {
  return new NextRequest(`http://${host}${path}`, {
    headers: { host, 'x-forwarded-for': '203.0.113.7' },
  })
}

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('ROOT_DOMAIN', 'localhost')
    vi.mocked(lookUpSite).mockResolvedValue({ kind: 'found' })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.mocked(lookUpSite).mockReset()
  })

  it('rewrites a showcase host to its site, kept out of search engines', async () => {
    const response = await proxy(requestFor('menuiserie-lambert.localhost:3000', '/services'))

    expect(lookUpSite).toHaveBeenCalledWith('menuiserie-lambert', '203.0.113.7')
    expect(isRewrite(response)).toBe(true)
    expect(getRewrittenUrl(response)).toBe(
      'http://menuiserie-lambert.localhost:3000/sites/menuiserie-lambert/services',
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('rewrites the home page of a showcase host without a trailing slash and keeps the query', async () => {
    const home = await proxy(requestFor('morel-paysage.localhost:3000', '/'))
    const zone = await proxy(requestFor('morel-paysage.localhost:3000', '/zone?vue=carte'))

    expect(getRewrittenUrl(home)).toBe('http://morel-paysage.localhost:3000/sites/morel-paysage')
    expect(getRewrittenUrl(zone)).toBe(
      'http://morel-paysage.localhost:3000/sites/morel-paysage/zone?vue=carte',
    )
  })

  it('serves the showcase of a demo instance copy', async () => {
    const response = await proxy(requestFor('menuiserie-lambert--k7x2mp.localhost:3000', '/'))

    expect(getRewrittenUrl(response)).toBe(
      'http://menuiserie-lambert--k7x2mp.localhost:3000/sites/menuiserie-lambert--k7x2mp',
    )
  })

  it.each(['/nulle-part', '/logo.png', '/services/x', '/devis/x'])(
    'sends %s, not a page of the site, to the site 404 with a 404 status',
    async (path) => {
      const response = await proxy(requestFor('menuiserie-lambert.localhost:3000', path))

      expect(getRewrittenUrl(response)).toBe(
        `http://menuiserie-lambert.localhost:3000/sites/menuiserie-lambert${path}`,
      )
      expect(response.status).toBe(404)
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    },
  )

  it('lists every page of app/sites/[slug], so none of them answers 404', () => {
    // Vitest runs from apps/web.
    const pages = readdirSync(join(process.cwd(), 'app/sites/[slug]'), { recursive: true })
      .map(String)
      .filter((path) => path.endsWith('/page.tsx') && !path.startsWith('['))
      .map((path) => `/${path.replace('/page.tsx', '')}`)

    expect([...SITE_PAGES].sort()).toEqual(['/', ...pages].sort())
  })

  it('answers 404 to a showcase host whose site does not exist, before any render', async () => {
    vi.mocked(lookUpSite).mockResolvedValue({ kind: 'missing' })

    const response = await proxy(requestFor('inconnu.localhost:3000', '/services'))

    expect(getRewrittenUrl(response)).toBe('http://inconnu.localhost:3000/sites/_introuvable')
    expect(response.status).toBe(404)
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('answers 503, uncached, when the API will not say whether the site exists', async () => {
    vi.mocked(lookUpSite).mockResolvedValue({ kind: 'unavailable', retryAfterSeconds: 42 })

    const response = await proxy(requestFor('menuiserie-lambert.localhost:3000', '/services'))

    expect(isRewrite(response)).toBe(false)
    expect(response.status).toBe(503)
    expect(response.headers.get('retry-after')).toBe('42')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(await response.text()).toMatch(/momentanément indisponible/)
  })

  it('sends the API calls of a showcase host to the API itself, with the robots header', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'http://api:4000')

    const response = await proxy(
      requestFor('menuiserie-lambert.localhost:3000', '/api/files/public/a.webp?v=2'),
    )

    // Not left to the next.config rewrite: Next drops the proxy's headers on an external rewrite.
    expect(getRewrittenUrl(response)).toBe('http://api:4000/api/files/public/a.webp?v=2')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(lookUpSite).not.toHaveBeenCalled()
  })

  it.each([
    '/_next/image?url=%2Fa.webp&w=256&q=75',
    '/icon.svg?icon.0abc.svg',
    '/apple-icon.png?apple-icon.0abc.png',
  ])('lets %s through on a showcase host, with the robots header', async (path) => {
    const response = await proxy(requestFor('menuiserie-lambert.localhost:3000', path))

    expect(isRewrite(response)).toBe(false)
    expect(response.headers.get('x-middleware-next')).toBe('1')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(lookUpSite).not.toHaveBeenCalled()
  })

  it('hides the internal showcase routes on the root host', async () => {
    const response = await proxy(requestFor('localhost:3000', '/sites/x'))

    expect(getRewrittenUrl(response)).toBe('http://localhost:3000/404')
    expect(response.headers.get('x-robots-tag')).toBeNull()
  })

  it('answers 418 to who asks the product for coffee', async () => {
    const response = await proxy(requestFor('localhost:3000', '/cafe'))

    expect(response.status).toBe(418)
    expect(getRewrittenUrl(response)).toBe('http://localhost:3000/cafe')
    expect((await proxy(requestFor('menuiserie-lambert.localhost:3000', '/cafe'))).status).toBe(404)
  })

  it.each([
    ['localhost:3000', '/'],
    ['localhost:3000', '/app/connexion'],
    ['menuiserie-lambert.localhost:3000', '/realisations'],
  ])('answers 418 to a scraper on %s%s', async (host, path) => {
    const request = requestFor(host, path)
    request.headers.set('user-agent', 'Mozilla/5.0 (compatible; GPTBot/1.2)')
    const response = await proxy(request)

    expect(response.status).toBe(418)
    expect(getRewrittenUrl(response)).toBe(`http://${host}/cafe`)
    expect(lookUpSite).not.toHaveBeenCalled()
  })

  it('lets the other pages of the root host through', async () => {
    const response = await proxy(requestFor('localhost:3000', '/app'))

    expect(isRewrite(response)).toBe(false)
    expect(response.headers.get('x-middleware-next')).toBe('1')
  })

  it('answers 404 to a host it does not serve, but lets the API rewrite through', async () => {
    expect((await proxy(requestFor('a.b.localhost', '/'))).status).toBe(404)
    expect((await proxy(requestFor('api.localhost:3000', '/'))).status).toBe(404)
    expect((await proxy(requestFor('example.com', '/'))).status).toBe(404)
    const health = await proxy(requestFor('127.0.0.1:3000', '/api/health'))
    expect(health.headers.get('x-middleware-next')).toBe('1')
  })

  it('serves /internal only to the internal network, not on a public host', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'etabli.test')
    const internal = await proxy(requestFor('etabli-web:3000', '/internal/revalidate'))
    expect(internal.headers.get('x-middleware-next')).toBe('1')

    expect((await proxy(requestFor('etabli.test', '/internal/revalidate'))).status).toBe(404)
    const showcase = await proxy(
      requestFor('menuiserie-lambert.etabli.test', '/internal/revalidate'),
    )
    expect(showcase.status).toBe(404)
    expect(isRewrite(showcase)).toBe(false)
    expect(showcase.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(lookUpSite).not.toHaveBeenCalled()
  })

  it('serves /internal on the root host in development, where the API calls localhost:3000', async () => {
    const root = await proxy(requestFor('localhost:3000', '/internal/revalidate'))
    expect(root.headers.get('x-middleware-next')).toBe('1')

    const internal = await proxy(requestFor('etabli-web:3000', '/internal/revalidate'))
    expect(internal.headers.get('x-middleware-next')).toBe('1')
    const showcase = await proxy(
      requestFor('menuiserie-lambert.localhost:3000', '/internal/revalidate'),
    )
    expect(showcase.status).toBe(404)
    expect(isRewrite(showcase)).toBe(false)
  })

  it('reads the root domain from ROOT_DOMAIN', async () => {
    vi.stubEnv('ROOT_DOMAIN', 'etabli.devgoblin.fr')

    const showcase = await proxy(requestFor('menuiserie-lambert.etabli.devgoblin.fr', '/zone'))
    expect(getRewrittenUrl(showcase)).toBe(
      'http://menuiserie-lambert.etabli.devgoblin.fr/sites/menuiserie-lambert/zone',
    )
    expect((await proxy(requestFor('menuiserie-lambert.localhost:3000', '/'))).status).toBe(404)
  })

  /** The nonce of the policy sent to the browser, checked to be the one Next renders with. */
  function nonceOf(response: Response): string | undefined {
    const policy = response.headers.get('content-security-policy')
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
    return /'nonce-([^']+)' 'strict-dynamic'/.exec(policy ?? '')?.[1]
  }

  it.each([
    ['localhost:3000', '/app'],
    ['localhost:3000', '/app/demandes?statut=nouvelle'],
    ['menuiserie-lambert.localhost:3000', '/devis'],
    ['menuiserie-lambert.localhost:3000', '/nulle-part'],
  ])('gives each request of %s%s its own script nonce', async (host, path) => {
    const first = nonceOf(await proxy(requestFor(host, path)))
    const second = nonceOf(await proxy(requestFor(host, path)))

    expect(first).toMatch(/^[\w+/=]{20,}$/)
    expect(second).toMatch(/^[\w+/=]{20,}$/)
    expect(second).not.toBe(first)
  })

  it('gives a nonce to the 404 of an unknown showcase host', async () => {
    vi.mocked(lookUpSite).mockResolvedValue({ kind: 'missing' })

    expect(nonceOf(await proxy(requestFor('inconnu.localhost:3000', '/')))).toBeDefined()
  })

  it.each(['/', '/sous-le-capot', '/application', '/sites/x'])(
    'leaves %s, prerendered or not under /app, to the policy of next.config',
    async (path) => {
      const response = await proxy(requestFor('localhost:3000', path))

      expect(response.headers.get('content-security-policy')).toBeNull()
    },
  )

  it.each([
    '/',
    '/services',
    '/logo.png',
    '/favicon.ico',
    '/api/health',
    '/internal/revalidate',
    '/_next/image',
    '/sites/x/logo.png',
  ])('runs on %s', (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true)
  })

  it('skips the build assets', () => {
    expect(unstable_doesMiddlewareMatch({ config, url: '/_next/static/chunks/a.js' })).toBe(false)
  })
})

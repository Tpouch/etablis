import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { InMemoryStorage } from '../../../test/fakes'
import { privateKey, publicKey, publicUrl } from '../../storage/keys'

const ORG = 'b3d1f0a2-4c5e-5f60-8a7b-9c0d1e2f3a4b'
const HTML = Buffer.from('<!doctype html><script>alert(document.cookie)</script>')
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>')

const storage = new InMemoryStorage()
const { app } = await createTestApp({ storage })
let webp: Buffer
let png: Buffer

const get = (url: string) => app.inject({ method: 'GET', url })

beforeAll(async () => {
  const image = sharp({ create: { width: 4, height: 4, channels: 3, background: '#2747d6' } })
  webp = await image.clone().webp().toBuffer()
  png = await image.clone().png().toBuffer()
  await storage.put(publicKey(ORG, 'hero.webp'), webp, 'image/webp')
  await storage.put(publicKey(ORG, 'logo', 'logo.png'), png, 'image/png')
  await storage.put(privateKey(ORG, 'requests', 'r1', '1.webp'), webp, 'image/webp')
  // Files that must never be served, whatever their stored type says.
  await storage.put(publicKey(ORG, 'page.webp'), HTML, 'image/webp')
  await storage.put(publicKey(ORG, 'page.html'), HTML, 'text/html')
  await storage.put(publicKey(ORG, 'logo.svg'), SVG, 'image/svg+xml')
  await storage.put(publicKey(ORG, 'mislabelled.webp'), png, 'image/webp')
})

describe('GET /api/files/public/:orgId/*', () => {
  it('serves a public WebP for a year, as immutable', async () => {
    const response = await get(publicUrl(publicKey(ORG, 'hero.webp')))

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe('image/webp')
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.rawPayload.equals(webp)).toBe(true)
  })

  it('serves a public PNG in a subfolder', async () => {
    const response = await get(publicUrl(publicKey(ORG, 'logo', 'logo.png')))

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe('image/png')
    expect(response.rawPayload.equals(png)).toBe(true)
  })

  it('answers 404 for a private key', async () => {
    const response = await get(`/api/files/public/${ORG}/private/requests/r1/1.webp`)

    expect(response.statusCode).toBe(404)
  })

  it('answers 404 for a missing file or an invalid organization id', async () => {
    expect((await get(`/api/files/public/${ORG}/public/nope.webp`)).statusCode).toBe(404)
    expect((await get(`/api/files/public/a_b/public/hero.webp`)).statusCode).toBe(404)
    expect((await get(`/api/files/public/${ORG}`)).statusCode).toBe(404)
  })

  it.each([
    `/api/files/public/${ORG}/public/../private/requests/r1/1.webp`,
    `/api/files/public/${ORG}/public/%2e%2e/private/requests/r1/1.webp`,
    `/api/files/public/${ORG}/public/..%2fprivate/requests/r1/1.webp`,
    `/api/files/public/..%2f..%2fetc/public/passwd`,
  ])('answers 404 for the traversal %s', async (url) => {
    const response = await get(url)

    expect(response.statusCode).toBe(404)
    expect(response.rawPayload.equals(webp)).toBe(false)
  })

  it.each(['page.webp', 'page.html', 'logo.svg', 'mislabelled.webp'])(
    'never serves %s, whose bytes are not the image type stored',
    async (name) => {
      const response = await get(publicUrl(publicKey(ORG, name)))

      expect(response.statusCode).toBe(404)
      expect(response.headers['content-type']).not.toMatch(/html|svg/)
    },
  )
})

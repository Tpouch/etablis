import type { ZodTypeProvider } from '@fastify/type-provider-zod'
import { MAX_QUOTE_PHOTOS } from '@etabli/shared/quote-request'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createTestApp } from '../test/app'

const BOUNDARY = 'etabli-test-boundary'

interface Part {
  name: string
  value: string
  filename?: string
}

function multipart(parts: Part[]): string {
  const body = parts.map(({ name, value, filename }) => {
    const disposition = filename
      ? `form-data; name="${name}"; filename="${filename}"\r\nContent-Type: image/jpeg`
      : `form-data; name="${name}"`
    return `--${BOUNDARY}\r\nContent-Disposition: ${disposition}\r\n\r\n${value}\r\n`
  })
  return `${body.join('')}--${BOUNDARY}--\r\n`
}

async function createUploadApp() {
  const { app, deps } = await createTestApp()
  app.post('/api/test/upload', async (request) => {
    const fields: { name: string; truncated: boolean }[] = []
    for await (const part of request.parts()) {
      if (part.type === 'file') await part.toBuffer()
      else fields.push({ name: part.fieldname, truncated: part.valueTruncated })
    }
    return { fields }
  })
  return (parts: Part[]) =>
    app.inject({
      method: 'POST',
      url: '/api/test/upload',
      headers: {
        origin: deps.env.PUBLIC_ORIGIN,
        'content-type': `multipart/form-data; boundary=${BOUNDARY}`,
      },
      payload: multipart(parts),
    })
}

const field = (index: number): Part => ({ name: `field${String(index)}`, value: 'x' })
const photo = (index: number): Part => ({
  name: 'photos',
  value: 'jpeg',
  filename: `${String(index)}.jpg`,
})

describe('buildApp', () => {
  it.each(['/api/public/sites/%00', '/api/app/requests?q=a%00b', '/api/app/projects/%00'])(
    'refuses the NUL character in %s',
    async (url) => {
      const { app } = await createTestApp()

      const response = await app.inject({ method: 'GET', url })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ error: 'invalid_request' })
    },
  )

  it('answers the health check', async () => {
    const { app } = await createTestApp()

    const response = await app.inject({ method: 'GET', url: '/api/health' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('publishes an OpenAPI 3 document and its UI under /api/docs', async () => {
    const { app } = await createTestApp()

    const document = await app.inject({ method: 'GET', url: '/api/docs/json' })
    const ui = await app.inject({ method: 'GET', url: '/api/docs' })

    expect(document.statusCode).toBe(200)
    expect(document.json<{ openapi: string }>().openapi).toMatch(/^3\./)
    expect(document.json<{ paths: Record<string, unknown> }>().paths).toHaveProperty('/api/health')
    expect(ui.statusCode).toBeLessThan(400)
  })

  it('exposes its dependencies to the modules', async () => {
    const { app, deps } = await createTestApp()

    expect(app.deps).toBe(deps)
  })

  it('sets security headers', async () => {
    const { app } = await createTestApp()

    const response = await app.inject({ method: 'GET', url: '/api/health' })

    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['content-security-policy']).toBeDefined()
  })

  it('answers 404 with a JSON error for an unknown route', async () => {
    const { app } = await createTestApp()

    const response = await app.inject({ method: 'GET', url: '/api/nope' })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
  })

  it('answers 400 invalid_request with the issues when a schema rejects the input', async () => {
    const { app } = await createTestApp()
    app
      .withTypeProvider<ZodTypeProvider>()
      .get(
        '/api/test/page',
        { schema: { querystring: z.object({ page: z.coerce.number().int().min(1) }) } },
        (request) => ({ page: request.query.page }),
      )

    const response = await app.inject({ method: 'GET', url: '/api/test/page?page=0' })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      error: 'invalid_request',
      issues: [{ path: ['page'], message: expect.any(String) as string }],
    })
  })

  it('gives the path of each rejected field, from the root of the body', async () => {
    const { app, deps } = await createTestApp()
    const body = z.object({
      services: z.array(z.object({ title: z.string().min(2, 'Trop court.') })),
    })
    app
      .withTypeProvider<ZodTypeProvider>()
      .post('/api/test/services', { schema: { body } }, () => ({ ok: true }))
    const post = (payload: unknown) =>
      app.inject({
        method: 'POST',
        url: '/api/test/services',
        headers: { origin: deps.env.PUBLIC_ORIGIN, 'content-type': 'application/json' },
        payload: JSON.stringify(payload),
      })

    const field = await post({ services: [{ title: 'Cuisines' }, { title: 'x' }] })
    const whole = await post(['not', 'an', 'object'])

    expect(field.json()).toEqual({
      error: 'invalid_request',
      issues: [{ path: ['services', '1', 'title'], message: 'Trop court.' }],
    })
    expect(whole.json()).toEqual({
      error: 'invalid_request',
      issues: [{ path: [], message: expect.any(String) as string }],
    })
  })

  it('keeps internal error details out of the response', async () => {
    const { app } = await createTestApp()
    app.get('/api/test/boom', () => {
      throw new Error('relation "secret_table" does not exist')
    })

    const response = await app.inject({ method: 'GET', url: '/api/test/boom' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ error: 'internal_error' })
  })

  it('names client errors raised by Fastify after their status', async () => {
    const { app, deps } = await createTestApp()
    app.post('/api/test/echo', (request) => request.body)

    const response = await app.inject({
      method: 'POST',
      url: '/api/test/echo',
      headers: { origin: deps.env.PUBLIC_ORIGIN, 'content-type': 'application/x-unknown' },
      payload: 'x',
    })

    expect(response.statusCode).toBe(415)
    expect(response.json()).toMatchObject({ error: 'unsupported_media_type' })
  })

  it('refuses a state-changing request from another origin', async () => {
    const { app } = await createTestApp()
    app.post('/api/app/x', () => ({ ok: true }))

    const response = await app.inject({
      method: 'POST',
      url: '/api/app/x',
      headers: { origin: 'http://menuiserie-lambert.localhost:3000' },
    })

    expect(response.statusCode).toBe(403)
    expect(response.json()).toEqual({ error: 'bad_origin' })
  })

  it('reads the visitor address from a trusted proxy only', async () => {
    const { app } = await createTestApp()
    app.get('/api/test/ip', (request) => ({ ip: request.ip }))
    const headers = { 'x-forwarded-for': '203.0.113.7' }

    const viaProxy = await app.inject({
      method: 'GET',
      url: '/api/test/ip',
      headers,
      remoteAddress: '127.0.0.1',
    })
    const direct = await app.inject({
      method: 'GET',
      url: '/api/test/ip',
      headers,
      remoteAddress: '198.51.100.1',
    })

    expect(viaProxy.json()).toEqual({ ip: '203.0.113.7' })
    expect(direct.json()).toEqual({ ip: '198.51.100.1' })
  })

  it('accepts a quote request with its photos', async () => {
    const upload = await createUploadApp()

    const response = await upload([
      ...Array.from({ length: 10 }, (_, index) => field(index)),
      ...Array.from({ length: MAX_QUOTE_PHOTOS }, (_, index) => photo(index)),
    ])

    expect(response.statusCode).toBe(200)
  })

  it.each([
    ['fields', Array.from({ length: 11 }, (_, index) => field(index))],
    ['photos', Array.from({ length: MAX_QUOTE_PHOTOS + 1 }, (_, index) => photo(index))],
  ])('answers 413 when a multipart body has too many %s', async (_label, parts) => {
    const upload = await createUploadApp()

    const response = await upload(parts)

    expect(response.statusCode).toBe(413)
    expect(response.json()).toMatchObject({ error: 'payload_too_large' })
  })

  it('truncates a multipart field longer than 64 KiB', async () => {
    const upload = await createUploadApp()

    const response = await upload([
      { name: 'small', value: 'x'.repeat(64 * 1024) },
      { name: 'large', value: 'x'.repeat(64 * 1024 + 1) },
    ])

    expect(response.json()).toEqual({
      fields: [
        { name: 'small', truncated: false },
        { name: 'large', truncated: true },
      ],
    })
  })
})

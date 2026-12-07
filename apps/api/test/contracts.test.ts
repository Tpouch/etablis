import { dashboardSchema } from '@etabli/shared/dashboard'
import { apiErrorSchema } from '@etabli/shared/errors'
import {
  dashboardFixture,
  requestDetailFixture,
  requestListFixture,
  siteViewFixture,
} from '@etabli/shared/fixtures'
import { requestDetailSchema, requestListSchema } from '@etabli/shared/requests'
import { siteViewSchema } from '@etabli/shared/site'
import type { ZodTypeProvider } from '@fastify/type-provider-zod'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createTestApp } from './app'

// The shared fixtures are what the web tests render: the API's serializer must accept them as
// they are, through the same response schemas the routes declare.
const contracts: [string, z.ZodType, unknown][] = [
  ['siteViewSchema', siteViewSchema, siteViewFixture],
  ['requestListSchema', requestListSchema, requestListFixture],
  ['requestDetailSchema', requestDetailSchema, requestDetailFixture],
  ['dashboardSchema', dashboardSchema, dashboardFixture],
]

describe('shared response contracts', () => {
  it.each(contracts)('serializes its fixture through %s', async (_name, schema, fixture) => {
    const { app } = await createTestApp()
    app
      .withTypeProvider<ZodTypeProvider>()
      .get('/api/test/contract', { schema: { response: { 200: schema } } }, () => fixture)

    const response = await app.inject({ method: 'GET', url: '/api/test/contract' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(fixture)
  })

  // Drizzle returns `Date` objects; response schemas want ISO strings. A mapping that forgets
  // `.toISOString()` makes the serializer fail, so the route answers 500.
  it('refuses a Date where the contract wants an ISO string', async () => {
    const { app } = await createTestApp()
    const [first, ...rest] = requestListFixture.items
    const withDate = {
      ...requestListFixture,
      items: [{ ...first, createdAt: new Date('2026-12-07T09:28:00.000Z') }, ...rest],
    }
    app.get(
      '/api/test/contract',
      { schema: { response: { 200: requestListSchema } } },
      () => withDate,
    )

    const response = await app.inject({ method: 'GET', url: '/api/test/contract' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ error: 'internal_error' })
  })
})

// Web reads every error body with the shared schema: each kind of error the API answers must
// parse with it, and lose nothing doing so.
describe('shared error contract', () => {
  async function errorApp() {
    const { app, deps } = await createTestApp()
    const typed = app.withTypeProvider<ZodTypeProvider>()
    typed.get(
      '/api/test/page',
      { schema: { querystring: z.object({ page: z.coerce.number() }) } },
      () => ({}),
    )
    typed.get('/api/test/boom', () => {
      throw new Error('relation "secret_table" does not exist')
    })
    typed.post('/api/test/echo', (request) => request.body)
    typed.get('/api/app/test/private', () => ({}))
    return { app, origin: deps.env.PUBLIC_ORIGIN }
  }

  it.each([
    [400, { method: 'GET', url: '/api/test/page?page=x' }],
    [401, { method: 'GET', url: '/api/app/test/private' }],
    [403, { method: 'POST', url: '/api/test/echo', headers: { origin: 'https://evil.example' } }],
    [404, { method: 'GET', url: '/api/nope' }],
    [404, { method: 'GET', url: '/api/files/public/org-1/public/nope.webp' }],
    [
      415,
      {
        method: 'POST',
        url: '/api/test/echo',
        headers: { 'content-type': 'application/x-unknown' },
      },
    ],
    [500, { method: 'GET', url: '/api/test/boom' }],
  ] as const)('answers %i with a body the schema reads', async (status, request) => {
    const { app, origin } = await errorApp()

    const response = await app.inject({
      ...request,
      headers: { origin, ...('headers' in request ? request.headers : {}) },
      payload: request.method === 'POST' ? 'x' : undefined,
    })

    expect(response.statusCode).toBe(status)
    const body: unknown = response.json()
    expect(apiErrorSchema.parse(body)).toEqual(body)
  })
})

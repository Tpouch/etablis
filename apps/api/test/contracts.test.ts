import { dashboardSchema } from '@etabli/shared/dashboard'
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
import type { z } from 'zod'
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

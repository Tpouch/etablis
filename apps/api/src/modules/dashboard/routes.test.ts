import type { QuoteStatus } from '@etabli/shared/enums'
import { dashboardSchema } from '@etabli/shared/dashboard'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { insertRequest } from '../../../test/requests'

const NOW = new Date('2026-12-07T09:00:00Z')
const { app, deps } = await createTestApp({ now: () => NOW })
const db = deps.db

const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000)

type Org = Awaited<ReturnType<typeof createOrgWithOwner>>
let a: Org

const get = (url: string, cookie = a.cookie) =>
  app.inject({ method: 'GET', url, headers: { cookie } })

/** Inserts a request for each `[status, days ago]` pair and returns their ids in that order. */
async function insertAll(organizationId: string, rows: [QuoteStatus, number][]) {
  const ids: string[] = []
  for (const [status, days] of rows) {
    ids.push(await insertRequest(db, organizationId, { status, createdAt: daysAgo(days) }))
  }
  return ids
}

beforeEach(async () => {
  await truncateAll(getTestDb())
  a = await createOrgWithOwner(deps, { slug: 'org-a' })
  const b = await createOrgWithOwner(deps, { slug: 'org-b' })
  // Another organization's requests, newer than all of A's: never counted nor listed.
  await insertAll(b.orgId, [
    ['won', 0],
    ['won', 0],
    ['lost', 0],
    ['new', 0],
  ])
})

describe('GET /api/app/dashboard', () => {
  it('sums the last 30 days of the active organization', async () => {
    const ids = await insertAll(a.orgId, [
      ['won', 1],
      ['won', 3],
      ['won', 5],
      ['lost', 7],
      ['new', 2],
      ['new', 4],
      // Outside the default range.
      ['lost', 60],
    ])

    const response = await get('/api/app/dashboard')

    expect(response.statusCode).toBe(200)
    const dashboard = dashboardSchema.parse(response.json())
    expect(dashboard.range).toBe('30d')
    expect(dashboard.countsByStatus).toEqual({
      new: 2,
      in_progress: 0,
      quote_sent: 0,
      won: 3,
      lost: 1,
    })
    expect(dashboard.conversionRate).toBe(0.75)
    expect(dashboard.recent.map((item) => item.id)).toEqual([
      ids[0],
      ids[4],
      ids[1],
      ids[5],
      ids[2],
    ])
  })

  it('includes older requests over 90 days', async () => {
    await insertAll(a.orgId, [
      ['won', 1],
      ['lost', 60],
      ['new', 120],
    ])

    const dashboard = dashboardSchema.parse((await get('/api/app/dashboard?range=90d')).json())

    expect(dashboard.range).toBe('90d')
    expect(dashboard.countsByStatus).toMatchObject({ new: 0, won: 1, lost: 1 })
    expect(dashboard.conversionRate).toBe(0.5)
  })

  it('has no conversion rate before any request is won or lost', async () => {
    await insertAll(a.orgId, [['new', 1]])

    const dashboard = dashboardSchema.parse((await get('/api/app/dashboard')).json())

    expect(dashboard.conversionRate).toBeNull()
    expect(dashboard.recent).toHaveLength(1)
  })

  it('refuses an unknown range', async () => {
    const response = await get('/api/app/dashboard?range=7d')

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ error: 'invalid_request' })
  })

  it('answers 401 without a session', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/app/dashboard' })

    expect(response.statusCode).toBe(401)
  })
})

import { requestListSchema } from '@etabli/shared/requests'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { InMemoryStorage } from '../../../test/fakes'
import { insertRequest, insertRequestPhoto } from '../../../test/requests'

const storage = new InMemoryStorage()
const { app, deps } = await createTestApp({ storage })
const db = deps.db

type Org = Awaited<ReturnType<typeof createOrgWithOwner>>
let a: Org
let b: Org

const get = (url: string, cookie = a.cookie) =>
  app.inject({ method: 'GET', url, headers: { cookie } })

/** Seconds after a fixed instant, so tests control the order of `created_at`. */
const at = (seconds: number) => new Date(Date.UTC(2026, 10, 1, 9) + seconds * 1000)

beforeEach(async () => {
  await truncateAll(getTestDb())
  a = await createOrgWithOwner(deps, { slug: 'org-a', name: 'Menuiserie A' })
  b = await createOrgWithOwner(deps, { slug: 'org-b', name: 'Paysage B' })
  await insertRequest(db, b.orgId, { name: 'Bastien Berger' })
})

describe('organization isolation', () => {
  it('lists only the active organization requests', async () => {
    const aRequestId = await insertRequest(db, a.orgId, { name: 'Alice Arnaud' })

    const response = await get('/api/app/requests')

    expect(response.statusCode).toBe(200)
    const list = requestListSchema.parse(response.json())
    expect(list.items.map((item) => item.id)).toEqual([aRequestId])
    expect(list.total).toBe(1)
    expect(list.countsByStatus).toEqual({ new: 1, in_progress: 0, quote_sent: 0, won: 0, lost: 0 })
  })
})

describe('GET /api/app/requests', () => {
  it('answers 401 without a session', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/app/requests' })

    expect(response.statusCode).toBe(401)
  })

  it('lists newest first, with unread and photo count', async () => {
    const older = await insertRequest(db, a.orgId, {
      createdAt: at(0),
      readAt: at(10),
      reference: 'DEV-2026-0136',
    })
    const newer = await insertRequest(db, a.orgId, { createdAt: at(60) })
    await insertRequestPhoto({ db, storage }, a.orgId, newer, Buffer.from('photo'))
    await insertRequestPhoto({ db, storage }, a.orgId, newer, Buffer.from('photo'))

    const list = requestListSchema.parse((await get('/api/app/requests')).json())

    expect(list.items).toMatchObject([
      { id: newer, unread: true, photoCount: 2, createdAt: at(60).toISOString() },
      { id: older, unread: false, photoCount: 0, reference: 'DEV-2026-0136' },
    ])
  })

  it('filters by status and keeps every status count', async () => {
    await insertRequest(db, a.orgId, { status: 'new' })
    const won = await insertRequest(db, a.orgId, { status: 'won' })
    await insertRequest(db, a.orgId, { status: 'lost' })

    const list = requestListSchema.parse((await get('/api/app/requests?status=won')).json())

    expect(list.items.map((item) => item.id)).toEqual([won])
    expect(list.total).toBe(1)
    expect(list.countsByStatus).toEqual({ new: 1, in_progress: 0, quote_sent: 0, won: 1, lost: 1 })
  })

  it.each([
    ['the reference', '2026-0142'],
    ['the name, ignoring case', 'claire'],
    ['the commune', 'THÔNES'],
    ['the work type', 'escalier'],
  ])('searches %s', async (_field, q) => {
    const match = await insertRequest(db, a.orgId, {
      reference: 'DEV-2026-0142',
      name: 'Claire Martin',
      commune: 'Thônes',
      workType: 'Escaliers',
    })
    await insertRequest(db, a.orgId, {
      reference: 'DEV-2026-0001',
      name: 'Hugo Fontaine',
      commune: 'Faverges',
      workType: 'Cuisines',
      status: 'won',
    })

    const list = requestListSchema.parse(
      (await get(`/api/app/requests?q=${encodeURIComponent(q)}`)).json(),
    )

    expect(list.items.map((item) => item.id)).toEqual([match])
    expect(list.total).toBe(1)
    expect(list.countsByStatus).toEqual({ new: 1, in_progress: 0, quote_sent: 0, won: 0, lost: 0 })
  })

  it.each(['%', '_', '\\'])('takes %s in the search literally', async (q) => {
    await insertRequest(db, a.orgId, { name: 'Claire Martin' })

    const list = requestListSchema.parse(
      (await get(`/api/app/requests?q=${encodeURIComponent(q)}`)).json(),
    )

    expect(list.total).toBe(0)
  })

  it('pages by 20', async () => {
    for (let i = 0; i < 25; i++) await insertRequest(db, a.orgId, { createdAt: at(i) })

    const first = requestListSchema.parse((await get('/api/app/requests')).json())
    const second = requestListSchema.parse((await get('/api/app/requests?page=2')).json())

    expect(first.items).toHaveLength(20)
    expect(second.items).toHaveLength(5)
    expect(first.total).toBe(25)
    expect(second.total).toBe(25)
    expect(second.items.at(-1)?.createdAt).toBe(at(0).toISOString())
  })

  it('refuses an invalid page', async () => {
    const response = await get('/api/app/requests?page=0')

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ error: 'invalid_request' })
  })
})

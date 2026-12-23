import { requestDetailSchema, requestListSchema } from '@etabli/shared/requests'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { InMemoryStorage } from '../../../test/fakes'
import { insertRequest, insertRequestPhoto } from '../../../test/requests'
import {
  quoteRequest,
  quoteRequestNote,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
} from '../../db/schema'

const PHOTO = Buffer.from('webp bytes')

const storage = new InMemoryStorage()
const { app, deps } = await createTestApp({ storage })
const db = deps.db

type Org = Awaited<ReturnType<typeof createOrgWithOwner>>
let a: Org
let b: Org
let bRequestId: string

const get = (url: string, cookie = a.cookie) =>
  app.inject({ method: 'GET', url, headers: { cookie } })

const patchStatus = (id: string, status: string) =>
  app.inject({
    method: 'PATCH',
    url: `/api/app/requests/${id}/status`,
    headers: { cookie: a.cookie, origin: deps.env.PUBLIC_ORIGIN },
    payload: { status },
  })

const postNote = (id: string, content: string) =>
  app.inject({
    method: 'POST',
    url: `/api/app/requests/${id}/notes`,
    headers: { cookie: a.cookie, origin: deps.env.PUBLIC_ORIGIN },
    payload: { content },
  })

/** Seconds after a fixed instant, so tests control the order of `created_at`. */
const at = (seconds: number) => new Date(Date.UTC(2026, 10, 1, 9) + seconds * 1000)

beforeEach(async () => {
  await truncateAll(getTestDb())
  a = await createOrgWithOwner(deps, { slug: 'org-a', name: 'Menuiserie A' })
  b = await createOrgWithOwner(deps, { slug: 'org-b', name: 'Paysage B' })
  bRequestId = await insertRequest(db, b.orgId, { name: 'Bastien Berger' })
})

/** Everything a workspace route could change on a request: the row, its notes and history. */
async function snapshot(id: string) {
  const [row] = await db.select().from(quoteRequest).where(eq(quoteRequest.id, id))
  const notes = await db
    .select()
    .from(quoteRequestNote)
    .where(eq(quoteRequestNote.quoteRequestId, id))
  const history = await db
    .select()
    .from(quoteRequestStatusHistory)
    .where(eq(quoteRequestStatusHistory.quoteRequestId, id))
  return { row, notes, history }
}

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

  it('answers 404 for the detail of another organization request, leaving it unread', async () => {
    const before = await snapshot(bRequestId)

    const response = await get(`/api/app/requests/${bRequestId}`)

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
    expect(await snapshot(bRequestId)).toEqual(before)
    expect(before.row?.readAt).toBeNull()
  })

  it('answers 404 to a status change of another organization request, leaving it unchanged', async () => {
    const before = await snapshot(bRequestId)

    const response = await patchStatus(bRequestId, 'in_progress')

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
    expect(await snapshot(bRequestId)).toEqual(before)
  })

  it('answers 404 to a note on another organization request, adding nothing', async () => {
    const before = await snapshot(bRequestId)

    const response = await postNote(bRequestId, 'Rappeler demain.')

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
    expect(await snapshot(bRequestId)).toEqual(before)
  })

  it('answers 404 for a photo of another organization request', async () => {
    const bPhotoId = await insertRequestPhoto({ db, storage }, b.orgId, bRequestId, PHOTO)
    const aRequestId = await insertRequest(db, a.orgId)

    for (const requestId of [bRequestId, aRequestId]) {
      const response = await get(`/api/app/requests/${requestId}/photos/${bPhotoId}`)

      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ error: 'not_found' })
    }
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

  it('counts every unread request of the business, whatever the filters and the page', async () => {
    for (let i = 0; i < 21; i++) await insertRequest(db, a.orgId, { createdAt: at(i) })
    await insertRequest(db, a.orgId, { status: 'won', readAt: at(60) })

    // The other business has an unread request too, which must not be counted.
    for (const query of ['', '?page=2', '?status=won', '?q=introuvable']) {
      const list = requestListSchema.parse((await get(`/api/app/requests${query}`)).json())
      expect(list.unreadCount).toBe(21)
    }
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

describe('GET /api/app/requests/:id', () => {
  it('returns the request with its photos, notes and history', async () => {
    const id = await insertRequest(db, a.orgId, { createdAt: at(0), reference: 'DEV-2026-0142' })
    const photoId = await insertRequestPhoto({ db, storage }, a.orgId, id, Buffer.from('photo'))
    await db.insert(quoteRequestNote).values([
      {
        organizationId: a.orgId,
        quoteRequestId: id,
        authorId: a.userId,
        content: 'Rappeler.',
        createdAt: at(20),
      },
      {
        organizationId: a.orgId,
        quoteRequestId: id,
        authorId: null,
        content: 'Photos reçues.',
        createdAt: at(10),
      },
    ])

    const response = await get(`/api/app/requests/${id}`)

    expect(response.statusCode).toBe(200)
    const detail = requestDetailSchema.parse(response.json())
    expect(detail).toMatchObject({
      id,
      reference: 'DEV-2026-0142',
      name: 'Claire Martin',
      email: 'claire.martin@mail.example',
      phone: '06 39 98 12 34',
      budget: '5k_10k',
      timeframe: 'within_3_months',
      timeframeDependsOnOtherWork: false,
      contactPreference: 'phone',
      consentAt: at(0).toISOString(),
      photoCount: 1,
      photos: [{ id: photoId, url: `/api/app/requests/${id}/photos/${photoId}` }],
      history: [{ previousStatus: null, newStatus: 'new', authorName: null }],
    })
    expect(detail.notes).toMatchObject([
      { authorName: null, content: 'Photos reçues.', createdAt: at(10).toISOString() },
      { authorName: 'org-a', content: 'Rappeler.', createdAt: at(20).toISOString() },
    ])
  })

  it('marks the request read the first time only', async () => {
    const id = await insertRequest(db, a.orgId)

    const first = requestDetailSchema.parse((await get(`/api/app/requests/${id}`)).json())
    const { row: afterFirst } = await snapshot(id)
    await get(`/api/app/requests/${id}`)
    const { row: afterSecond } = await snapshot(id)

    expect(first.unread).toBe(false)
    expect(afterFirst?.readAt).toBeInstanceOf(Date)
    expect(afterSecond?.readAt).toEqual(afterFirst?.readAt)
  })

  it('answers 404 for an unknown id', async () => {
    const response = await get('/api/app/requests/nope')

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
  })
})

describe('PATCH /api/app/requests/:id/status', () => {
  it('moves a new request in progress and records who did it', async () => {
    const id = await insertRequest(db, a.orgId, { createdAt: at(0) })

    const response = await patchStatus(id, 'in_progress')

    expect(response.statusCode).toBe(200)
    const detail = requestDetailSchema.parse(response.json())
    expect(detail.status).toBe('in_progress')
    expect(detail.history).toMatchObject([
      { previousStatus: null, newStatus: 'new', authorName: null },
      { previousStatus: 'new', newStatus: 'in_progress', authorName: 'org-a' },
    ])
    const { history } = await snapshot(id)
    expect(history.find((entry) => entry.newStatus === 'in_progress')?.authorId).toBe(a.userId)
  })

  it('answers 422 to a transition the workflow forbids, leaving the request unchanged', async () => {
    const id = await insertRequest(db, a.orgId)
    const before = await snapshot(id)

    const response = await patchStatus(id, 'won')

    expect(response.statusCode).toBe(422)
    expect(response.json()).toEqual({ error: 'invalid_transition' })
    expect(await snapshot(id)).toEqual(before)
  })

  it('refuses an unknown status', async () => {
    const id = await insertRequest(db, a.orgId)

    const response = await patchStatus(id, 'archived')

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ error: 'invalid_request' })
  })
})

describe('POST /api/app/requests/:id/notes', () => {
  it('adds a note signed by its author', async () => {
    const id = await insertRequest(db, a.orgId)

    const response = await postNote(id, '  Rappeler en fin de journée.  ')

    expect(response.statusCode).toBe(201)
    const detail = requestDetailSchema.parse(response.json())
    expect(detail.notes).toMatchObject([
      { authorName: 'org-a', content: 'Rappeler en fin de journée.' },
    ])
    const reloaded = requestDetailSchema.parse((await get(`/api/app/requests/${id}`)).json())
    expect(reloaded.notes).toEqual(detail.notes)
  })

  it('refuses an empty note', async () => {
    const id = await insertRequest(db, a.orgId)

    const response = await postNote(id, '   ')

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ error: 'invalid_request' })
    expect((await snapshot(id)).notes).toEqual([])
  })
})

describe('GET /api/app/requests/:id/photos/:photoId', () => {
  it('serves the private photo, never to be cached by a shared cache', async () => {
    const id = await insertRequest(db, a.orgId)
    const photoId = await insertRequestPhoto({ db, storage }, a.orgId, id, PHOTO)

    const response = await get(`/api/app/requests/${id}/photos/${photoId}`)

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe('image/webp')
    expect(response.headers['cache-control']).toBe('private, no-store')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.rawPayload.equals(PHOTO)).toBe(true)
  })

  it('answers 404 for a photo of another request of the organization', async () => {
    const id = await insertRequest(db, a.orgId)
    const other = await insertRequest(db, a.orgId)
    const photoId = await insertRequestPhoto({ db, storage }, a.orgId, other, PHOTO)

    expect((await get(`/api/app/requests/${id}/photos/${photoId}`)).statusCode).toBe(404)
  })

  it('answers 404 when the stored file is missing', async () => {
    const id = await insertRequest(db, a.orgId)
    const photoId = await insertRequestPhoto({ db, storage }, a.orgId, id, PHOTO)
    const [row] = await db
      .select({ key: quoteRequestPhoto.storageKey })
      .from(quoteRequestPhoto)
      .where(eq(quoteRequestPhoto.id, photoId))
    await storage.delete(row?.key ?? '')

    expect((await get(`/api/app/requests/${id}/photos/${photoId}`)).statusCode).toBe(404)
  })
})

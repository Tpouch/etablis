import { siteTag } from '@etabli/shared/revalidate'
import { siteEditSchema, type ServicesUpdate, type SiteSettingsUpdate } from '@etabli/shared/site'
import { asc, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { businessRows } from '../../../test/demo'
import { InMemoryStorage, RecordingRevalidator } from '../../../test/fakes'
import { insertRequest } from '../../../test/requests'
import { insertSiteSettings } from '../../../test/sites'
import { organization, quoteRequest, service } from '../../db/schema'
import { loadSiteView } from '../../sites/load-site-view'
import { publicKey } from '../../storage/keys'

const db = getTestDb()

const update: SiteSettingsUpdate = {
  profile: { name: 'Menuiserie Alpine', shortName: 'Alpine', trade: 'Ébénisterie', city: 'Thônes' },
  tagline: 'Le bois sur mesure',
  description: 'Agencement et mobilier en bois massif.',
  phone: '06 12 34 56 78',
  email: 'bonjour@alpine.example',
  address: '2 rue du Rabot, 74230 Thônes',
  accent: 'sapin',
  serviceArea: { communes: [{ name: 'Thônes', band: 'lt15' }] },
}

/** A fresh app with two businesses, A signed in, each with a site. */
async function setup() {
  await truncateAll(db)
  const revalidator = new RecordingRevalidator()
  const storage = new InMemoryStorage()
  const { app, deps } = await createTestApp({ revalidator, storage })
  const a = await createOrgWithOwner(deps, { slug: 'org-a', name: 'Menuiserie A' })
  const b = await createOrgWithOwner(deps, { slug: 'org-b', name: 'Paysage B' })
  await insertSiteSettings(db, a.orgId)
  await insertSiteSettings(db, b.orgId)
  const send = (method: 'GET' | 'PUT' | 'DELETE', path: string, payload?: object) =>
    app.inject({
      method,
      url: `/api/app/site${path}`,
      headers: { cookie: a.cookie, origin: deps.env.PUBLIC_ORIGIN },
      ...(payload && { payload }),
    })
  return { app, deps, revalidator, storage, a, b, send }
}

let context: Awaited<ReturnType<typeof setup>>
beforeEach(async () => {
  context = await setup()
})

const serviceFields = {
  title: 'Cuisines',
  description: 'Cuisines sur mesure.',
  bullets: ['Plan', 'Pose'],
  visible: true,
}

/** Inserts services of the organization in this order, and returns their ids. */
async function insertServices(
  orgId: string,
  services: Partial<typeof service.$inferInsert>[],
): Promise<string[]> {
  const rows = await db
    .insert(service)
    .values(
      services.map((values, position) => ({
        ...serviceFields,
        organizationId: orgId,
        position,
        ...values,
      })),
    )
    .returning({ id: service.id })
  return rows.map(({ id }) => id)
}

const servicesOf = (orgId: string) =>
  db.select().from(service).where(eq(service.organizationId, orgId)).orderBy(asc(service.position))

/** Everything a site route could change on an organization. */
async function snapshot(orgId: string) {
  const org = await db.select().from(organization).where(eq(organization.id, orgId))
  return { org, rows: await businessRows(db, [orgId]) }
}

describe('organization isolation', () => {
  it('changes only the active organization settings', async () => {
    const { b, send } = context
    const before = await snapshot(b.orgId)

    expect((await send('PUT', '', update)).statusCode).toBe(200)

    expect(await snapshot(b.orgId)).toEqual(before)
  })

  it('answers 404 to a service of another organization and changes neither', async () => {
    const { a, b, send, revalidator } = context
    const [own] = await insertServices(a.orgId, [{}])
    const [foreign] = await insertServices(b.orgId, [{}])
    const before = [await snapshot(a.orgId), await snapshot(b.orgId)]

    const response = await send('PUT', '/services', {
      services: [
        { ...serviceFields, id: own, title: 'Changé' },
        { ...serviceFields, id: foreign, title: 'Volé' },
      ],
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
    expect([await snapshot(a.orgId), await snapshot(b.orgId)]).toEqual(before)
    expect(revalidator.calls).toEqual([])
  })

  it('leaves the services of another organization when it removes its own', async () => {
    const { a, b, send } = context
    await insertServices(a.orgId, [{}])
    await insertServices(b.orgId, [{}])
    const before = await snapshot(b.orgId)

    expect((await send('PUT', '/services', { services: [] })).statusCode).toBe(200)

    expect(await servicesOf(a.orgId)).toEqual([])
    expect(await snapshot(b.orgId)).toEqual(before)
  })
})

describe('GET /api/app/site', () => {
  it('answers 401 without a session', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/app/site' })

    expect(response.statusCode).toBe(401)
  })

  it('answers 404 when the organization has no site', async () => {
    const { app, deps } = context
    const { cookie } = await createOrgWithOwner(deps, { slug: 'org-c' })
    const headers = { cookie, origin: deps.env.PUBLIC_ORIGIN }

    const read = await app.inject({ method: 'GET', url: '/api/app/site', headers })
    const write = await app.inject({
      method: 'PUT',
      url: '/api/app/site',
      headers,
      payload: update,
    })

    for (const response of [read, write]) {
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ error: 'not_found' })
    }
    const [org] = await db.select().from(organization).where(eq(organization.slug, 'org-c'))
    expect(org?.name).toBe('org-c')
  })

  it('returns the profile and the settings', async () => {
    const response = await context.send('GET', '')

    expect(response.statusCode).toBe(200)
    expect(siteEditSchema.parse(response.json())).toMatchObject({
      settings: {
        profile: { name: 'Menuiserie A', shortName: 'Test', trade: 'Menuiserie', city: 'Annecy' },
        accent: 'cordeau',
        logoUrl: null,
        heroPhotoUrl: null,
      },
      services: [],
    })
  })
})

describe('PUT /api/app/site', () => {
  it('updates the settings and the profile, never the slug, and drops the cached site', async () => {
    const { send, revalidator } = context

    const response = await send('PUT', '', { ...update, profile: { ...update.profile, slug: 'x' } })

    expect(response.statusCode).toBe(200)
    expect(siteEditSchema.parse(response.json()).settings).toEqual({
      ...update,
      logoUrl: null,
      heroPhotoUrl: null,
    })
    expect(await loadSiteView(db, 'org-a')).toMatchObject({
      organization: { slug: 'org-a', ...update.profile },
      settings: { tagline: update.tagline, accent: 'sapin', serviceArea: update.serviceArea },
    })
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('answers 400 to an unknown accent and changes nothing', async () => {
    const { a, send, revalidator } = context
    const before = await snapshot(a.orgId)

    const response = await send('PUT', '', { ...update, accent: 'fuchsia' })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: 'invalid_request',
      issues: [{ path: ['accent'] }],
    })
    expect(await snapshot(a.orgId)).toEqual(before)
    expect(revalidator.calls).toEqual([])
  })

  it('still succeeds when web is down', async () => {
    const { send, revalidator } = context
    revalidator.revalidate = () => Promise.reject(new Error('web is down'))

    const response = await send('PUT', '', update)

    expect(response.statusCode).toBe(200)
    expect((await loadSiteView(db, 'org-a'))?.settings.tagline).toBe(update.tagline)
  })
})

describe('PUT /api/app/site/services', () => {
  it('reorders, hides, edits, adds and deletes in one replacement', async () => {
    const { a, send, revalidator } = context
    const photoKey = publicKey(a.orgId, 'services', 'photo.webp')
    const [first, second, third] = await insertServices(a.orgId, [
      { title: 'Cuisines' },
      { title: 'Escaliers', photoKey },
      { title: 'Terrasses' },
    ])
    const body: ServicesUpdate = {
      services: [
        { ...serviceFields, id: third, title: 'Terrasses bois' },
        { ...serviceFields, title: 'Dressings' },
        { ...serviceFields, id: second, title: 'Escaliers', visible: false },
      ],
    }

    const response = await send('PUT', '/services', body)

    expect(response.statusCode).toBe(200)
    const { services } = siteEditSchema.parse(response.json())
    expect(services.map(({ title, visible }) => [title, visible])).toEqual([
      ['Terrasses bois', true],
      ['Dressings', true],
      ['Escaliers', false],
    ])
    expect([services[0]?.id, services[2]?.id]).toEqual([third, second])
    expect(services[2]?.photoUrl).toContain('photo.webp')
    expect(services.map(({ id }) => id)).not.toContain(first)
    const view = await loadSiteView(db, 'org-a')
    expect(view?.services.map(({ title }) => title)).toEqual(['Terrasses bois', 'Dressings'])
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('deletes the photo of a removed service, unless another service uses it', async () => {
    const { a, send, storage } = context
    const alone = publicKey(a.orgId, 'services', 'alone.webp')
    const shared = publicKey(a.orgId, 'services', 'shared.webp')
    for (const key of [alone, shared]) await storage.put(key, Buffer.from('x'), 'image/webp')
    const ids = await insertServices(a.orgId, [
      { photoKey: alone },
      { photoKey: shared },
      { photoKey: shared },
    ])

    await send('PUT', '/services', { services: [{ ...serviceFields, id: ids[2] }] })

    expect([...storage.files.keys()]).toEqual([shared])
  })

  it('keeps the photo of a removed service when web is down: cached pages still show it', async () => {
    const { a, send, storage, revalidator } = context
    const photoKey = publicKey(a.orgId, 'services', 'photo.webp')
    await storage.put(photoKey, Buffer.from('x'), 'image/webp')
    await insertServices(a.orgId, [{ photoKey }])
    revalidator.revalidate = () => Promise.reject(new Error('web is down'))

    expect((await send('PUT', '/services', { services: [] })).statusCode).toBe(200)

    expect(await servicesOf(a.orgId)).toEqual([])
    expect([...storage.files.keys()]).toEqual([photoKey])
  })

  it('keeps the quote requests of a removed service', async () => {
    const { a, send } = context
    const [serviceId] = await insertServices(a.orgId, [{}])
    const requestId = await insertRequest(db, a.orgId, { serviceId })

    expect((await send('PUT', '/services', { services: [] })).statusCode).toBe(200)

    const [request] = await db.select().from(quoteRequest).where(eq(quoteRequest.id, requestId))
    expect(request).toMatchObject({ serviceId: null, workType: 'Dressings et placards' })
  })

  it('answers 400 past 12 services', async () => {
    const { send } = context

    const response = await send('PUT', '/services', {
      services: Array.from({ length: 13 }, () => serviceFields),
    })

    expect(response.statusCode).toBe(400)
  })
})

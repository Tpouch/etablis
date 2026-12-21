import { siteTag } from '@etabli/shared/revalidate'
import { siteEditSchema, type SiteSettingsUpdate } from '@etabli/shared/site'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { businessRows } from '../../../test/demo'
import { RecordingRevalidator } from '../../../test/fakes'
import { insertSiteSettings } from '../../../test/sites'
import { organization } from '../../db/schema'
import { loadSiteView } from '../../sites/load-site-view'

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
  const { app, deps } = await createTestApp({ revalidator })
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
  return { app, deps, revalidator, a, b, send }
}

let context: Awaited<ReturnType<typeof setup>>
beforeEach(async () => {
  context = await setup()
})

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

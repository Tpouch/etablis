import { eq, getTableName } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { beforeEach, describe, expect, it } from 'vitest'
import { getTestDb, truncateAll } from '../../../test/db'
import {
  demoInstance,
  organization,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestNote,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  service,
  siteSettings,
  user,
} from './index'

const db = getTestDb()

const businessTables = [
  siteSettings,
  service,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestPhoto,
  quoteRequestNote,
  quoteRequestStatusHistory,
]

async function createOrganization(id: string, demoInstanceId?: string) {
  await db.insert(organization).values({
    id,
    demoInstanceId,
    name: `Entreprise ${id}`,
    slug: id,
    shortName: id,
    trade: 'Menuiserie',
    city: 'Annecy',
    createdAt: new Date(),
  })
}

async function createUser(id: string) {
  const now = new Date()
  await db.insert(user).values({
    id,
    name: 'Julien Lambert',
    email: `${id}@lambert.example`,
    createdAt: now,
    updatedAt: now,
  })
}

function newRequest(organizationId: string, reference: string) {
  return {
    organizationId,
    reference,
    workType: 'Escalier',
    description: 'Un escalier en chêne pour la maison.',
    commune: 'Annecy',
    budget: '5k_10k' as const,
    timeframe: 'within_3_months' as const,
    name: 'Claire Martin',
    email: 'claire@mail.example',
    phone: '06 39 98 12 34',
    contactPreference: 'phone' as const,
    consentAt: new Date(),
  }
}

interface Ids {
  serviceId: string
  projectId: string
  quoteRequestId: string
}

/** One row in every business table, all owned by `organizationId`. */
async function fillOrganization(organizationId: string, authorId: string | null): Promise<Ids> {
  await db.insert(siteSettings).values({
    organizationId,
    tagline: 'Menuiserie sur mesure',
    description: 'Escaliers, cuisines et agencements.',
    phone: '04 50 00 00 00',
    email: 'atelier@lambert.example',
    address: '1 rue du Lac, Annecy',
  })
  const [svc] = await db
    .insert(service)
    .values({ organizationId, title: 'Escaliers', description: 'Sur mesure', position: 0 })
    .returning()
  const [proj] = await db
    .insert(project)
    .values({
      organizationId,
      title: 'Escalier en chêne',
      category: 'Escalier',
      city: 'Annecy',
      year: 2026,
      description: 'Avant et après.',
      position: 0,
    })
    .returning()
  await db.insert(projectPhoto).values({
    organizationId,
    projectId: proj?.id ?? '',
    storageKey: `orgs/${organizationId}/public/projects/1.webp`,
    position: 0,
    role: 'before',
  })
  const [request] = await db
    .insert(quoteRequest)
    .values({ ...newRequest(organizationId, 'DEV-2026-0001'), serviceId: svc?.id ?? null })
    .returning()
  const quoteRequestId = request?.id ?? ''
  await db.insert(quoteRequestPhoto).values({
    organizationId,
    quoteRequestId,
    storageKey: `orgs/${organizationId}/private/requests/${quoteRequestId}/1.webp`,
    sizeBytes: 1024,
    mime: 'image/webp',
  })
  await db.insert(quoteRequestNote).values({
    organizationId,
    quoteRequestId,
    authorId,
    content: 'Rappeler mardi.',
  })
  await db.insert(quoteRequestStatusHistory).values({
    organizationId,
    quoteRequestId,
    previousStatus: null,
    newStatus: 'new',
  })
  return { serviceId: svc?.id ?? '', projectId: proj?.id ?? '', quoteRequestId }
}

describe('database schema', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it.each(businessTables.map((table) => [getTableName(table), table] as const))(
    'makes %s belong to an organization, deleted with it',
    (_name, table) => {
      const config = getTableConfig(table)
      const toOrganization = config.foreignKeys.filter(
        (key) => key.reference().foreignTable === organization,
      )
      // A parent is referenced together with its organization, so a row can
      // never point at a row of another organization.
      const toParents = config.foreignKeys
        .map((key) => key.reference())
        .filter(({ foreignTable }) => foreignTable !== organization && foreignTable !== user)

      expect(table.organizationId.notNull).toBe(true)
      expect(toOrganization).toHaveLength(1)
      expect(toOrganization[0]?.onDelete).toBe('cascade')
      for (const { columns, foreignColumns } of toParents) {
        expect(columns.map((column) => column.name)[0]).toBe('organization_id')
        expect(foreignColumns.map((column) => column.name)).toEqual(['organization_id', 'id'])
      }
      if (table !== siteSettings) {
        expect(config.indexes.map((index) => index.config.columns.length)).toContain(2)
        expect(config.indexes[0]?.config.columns[1]).toMatchObject({
          indexConfig: { order: 'desc' },
        })
      }
    },
  )

  it('refreshes updated_at when site settings change', async () => {
    await createOrganization('lambert')
    await fillOrganization('lambert', null)
    const lastEdit = new Date('2026-01-01T00:00:00Z')
    await db.update(siteSettings).set({ updatedAt: lastEdit })

    await db.update(siteSettings).set({ tagline: 'Escaliers en chêne' })

    const settings = await db.query.siteSettings.findFirst()
    expect(settings?.updatedAt.getTime()).toBeGreaterThan(lastEdit.getTime())
  })

  it('applies the defaults of a new quote request and site settings', async () => {
    await createOrganization('lambert')
    await createUser('julien')
    await fillOrganization('lambert', 'julien')

    const request = await db.query.quoteRequest.findFirst({
      with: { photos: true, notes: { with: { author: true } }, history: true, service: true },
    })
    const settings = await db.query.siteSettings.findFirst()
    const withPhotos = await db.query.project.findFirst({ with: { photos: true } })

    expect(request?.status).toBe('new')
    expect(request?.readAt).toBeNull()
    expect(request?.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(request?.photos).toHaveLength(1)
    expect(request?.notes[0]?.author?.name).toBe('Julien Lambert')
    expect(request?.history[0]?.newStatus).toBe('new')
    expect(request?.service?.title).toBe('Escaliers')
    expect(settings?.accent).toBe('cordeau')
    expect(settings?.serviceArea).toEqual({ communes: [] })
    expect(withPhotos?.photos[0]?.role).toBe('before')
  })

  it('deletes every business row of an organization with it, and only those', async () => {
    await createUser('julien')
    await createOrganization('lambert')
    await createOrganization('morel')
    await fillOrganization('lambert', 'julien')
    await fillOrganization('morel', 'julien')

    await db.delete(organization).where(eq(organization.id, 'lambert'))

    for (const table of businessTables) {
      expect(await db.$count(table, eq(table.organizationId, 'lambert'))).toBe(0)
      expect(await db.$count(table, eq(table.organizationId, 'morel'))).toBe(1)
    }
  })

  it('keeps references unique within an organization only', async () => {
    await createOrganization('lambert')
    await createOrganization('morel')
    await db.insert(quoteRequest).values(newRequest('lambert', 'DEV-2026-0001'))

    await expect(
      db.insert(quoteRequest).values(newRequest('morel', 'DEV-2026-0001')),
    ).resolves.toBeDefined()
    await expect(
      db.insert(quoteRequest).values(newRequest('lambert', 'DEV-2026-0001')),
    ).rejects.toThrow()
  })

  it.each([
    [
      'a project photo',
      (ids: Ids) =>
        db.insert(projectPhoto).values({
          organizationId: 'morel',
          projectId: ids.projectId,
          storageKey: 'orgs/morel/public/projects/1.webp',
          position: 0,
        }),
    ],
    [
      'a quote request photo',
      (ids: Ids) =>
        db.insert(quoteRequestPhoto).values({
          organizationId: 'morel',
          quoteRequestId: ids.quoteRequestId,
          storageKey: 'orgs/morel/private/requests/1.webp',
          sizeBytes: 1024,
          mime: 'image/webp',
        }),
    ],
    [
      'a note',
      (ids: Ids) =>
        db.insert(quoteRequestNote).values({
          organizationId: 'morel',
          quoteRequestId: ids.quoteRequestId,
          content: 'Rappeler mardi.',
        }),
    ],
    [
      'a status change',
      (ids: Ids) =>
        db.insert(quoteRequestStatusHistory).values({
          organizationId: 'morel',
          quoteRequestId: ids.quoteRequestId,
          newStatus: 'won',
        }),
    ],
    [
      'a quote request',
      (ids: Ids) =>
        db
          .insert(quoteRequest)
          .values({ ...newRequest('morel', 'DEV-2026-0002'), serviceId: ids.serviceId }),
    ],
  ])('refuses %s attached to another organization', async (_label, insert) => {
    await createOrganization('lambert')
    await createOrganization('morel')
    const ids = await fillOrganization('lambert', null)

    await expect(insert(ids)).rejects.toThrow()
  })

  describe.each([
    [
      'project_photo.storage_key',
      'project_photo_storage_key_check',
      (key: string) =>
        db
          .update(projectPhoto)
          .set({ storageKey: key })
          .where(eq(projectPhoto.organizationId, 'lambert'))
          .returning(),
    ],
    [
      'quote_request_photo.storage_key',
      'quote_request_photo_storage_key_check',
      (key: string) =>
        db
          .update(quoteRequestPhoto)
          .set({ storageKey: key })
          .where(eq(quoteRequestPhoto.organizationId, 'lambert'))
          .returning(),
    ],
    [
      'service.photo_key',
      'service_photo_key_check',
      (key: string) =>
        db
          .update(service)
          .set({ photoKey: key })
          .where(eq(service.organizationId, 'lambert'))
          .returning(),
    ],
    [
      'site_settings.logo_key',
      'site_settings_logo_key_check',
      (key: string) =>
        db
          .update(siteSettings)
          .set({ logoKey: key })
          .where(eq(siteSettings.organizationId, 'lambert'))
          .returning(),
    ],
    [
      'site_settings.hero_photo_key',
      'site_settings_hero_photo_key_check',
      (key: string) =>
        db
          .update(siteSettings)
          .set({ heroPhotoKey: key })
          .where(eq(siteSettings.organizationId, 'lambert'))
          .returning(),
    ],
  ])('%s', (_column, constraint, setKey) => {
    beforeEach(async () => {
      await createOrganization('lambert')
      await createOrganization('morel')
      await fillOrganization('lambert', null)
    })

    it('accepts a key under its own organization', async () => {
      expect(await setKey('orgs/lambert/public/photo.webp')).toHaveLength(1)
    })

    it.each([
      'orgs/morel/public/photo.webp',
      'orgs/lambertx/public/photo.webp',
      'orgs/lambert',
      'lambert/public/photo.webp',
    ])('refuses the key %s', async (key) => {
      await expect(setKey(key)).rejects.toMatchObject({ cause: { constraint } })
    })
  })

  it('detaches quote requests from a deleted service and keeps them in their organization', async () => {
    await createOrganization('lambert')
    const { serviceId } = await fillOrganization('lambert', null)

    await db.delete(service).where(eq(service.id, serviceId))

    const request = await db.query.quoteRequest.findFirst()
    expect(request?.serviceId).toBeNull()
    expect(request?.organizationId).toBe('lambert')
  })

  it('deletes the organizations of a demo instance with it', async () => {
    const [instance] = await db
      .insert(demoInstance)
      .values({ key: 'ab2c7d', expiresAt: new Date() })
      .returning()
    await createOrganization('demo-lambert', instance?.id)
    await createOrganization('lambert')

    await db.delete(demoInstance)

    const left = await db.query.organization.findMany()
    expect(left.map(({ id }) => id)).toEqual(['lambert'])
  })

  it('keeps a demo instance when its user is deleted, so destroy stays idempotent', async () => {
    await createUser('julien')
    const [instance] = await db
      .insert(demoInstance)
      .values({ key: 'ab2c7d', userId: 'julien', expiresAt: new Date() })
      .returning()

    await db.delete(user).where(eq(user.id, 'julien'))

    const kept = await db.query.demoInstance.findFirst({ with: { user: true } })
    expect(kept?.id).toBe(instance?.id)
    expect(kept?.userId).toBeNull()
    expect(kept?.endedAt).toBeNull()
  })
})

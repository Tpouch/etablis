import { DEMO_KEY_PATTERN } from '@etabli/shared/demo'
import type { QuoteRequestCreate } from '@etabli/shared/quote-request'
import { formatReference, parseReference, referenceYear } from '@etabli/shared/reference'
import { and, eq, inArray, max } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { LAMBERT_ORG_ID, MOREL_ORG_ID } from '../../seed/seed'
import { createTestApp } from '../../test/app'
import { cookieHeader } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import {
  BUSINESS_TABLES,
  businessRows,
  seedDemoTemplates,
  warmUpSeed,
  TEMPLATE_ORG_IDS,
  templateSnapshot,
} from '../../test/demo'
import { InMemoryStorage } from '../../test/fakes'
import { account, demoInstance, member, organization, quoteRequest, user } from '../db/schema'
import type { AppDeps } from '../deps'
import { createQuoteRequest } from '../quote-requests/create-quote-request'
import { orgPrefix } from '../storage/keys'
import { createInstance, signInToInstance } from './create-instance'

const HOUR = 60 * 60 * 1000
// Months after the seed was written: the copied inbox must still look recent.
const NOW = new Date('2027-06-15T12:00:00Z')

const quoteInput: QuoteRequestCreate = {
  serviceId: null,
  workType: 'Autre projet',
  description: 'Remplacer les volets battants de la maison par des volets en mélèze.',
  commune: 'Seynod (74600)',
  budget: '2k_5k',
  timeframe: 'within_month',
  timeframeDependsOnOtherWork: false,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  consent: true,
}

const db = getTestDb()
beforeAll(() => warmUpSeed(db), 60_000)

async function setup(overrides: Partial<AppDeps> = {}) {
  const { deps } = await createTestApp({ now: () => NOW, ...overrides })
  await seedDemoTemplates(deps)
  return deps
}

function storedKeys(storage: InMemoryStorage, prefix: string): string[] {
  return [...storage.files.keys()].filter((key) => key.startsWith(prefix)).sort()
}

/** Every timestamp of a row, by column. */
function datesOf(row: Record<string, unknown>): Date[] {
  return Object.values(row).filter((value): value is Date => value instanceof Date)
}

describe('createInstance', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it('copies each template into an organization of the instance', async () => {
    const deps = await setup()

    const created = await createInstance(deps)

    expect(created.key).toMatch(DEMO_KEY_PATTERN)
    expect(created.expiresAt).toEqual(new Date(NOW.getTime() + 72 * HOUR))
    const [instance] = await db.select().from(demoInstance)
    expect(instance).toMatchObject({
      id: created.instanceId,
      key: created.key,
      expiresAt: created.expiresAt,
      leftAt: null,
      lastSeenAt: NOW,
      endedAt: null,
    })
    const orgs = await db
      .select()
      .from(organization)
      .where(eq(organization.demoInstanceId, created.instanceId))
    expect(orgs.map((org) => org.slug).sort()).toEqual([
      `menuiserie-lambert--${created.key}`,
      `morel-paysage--${created.key}`,
    ])
    expect(orgs.every((org) => !org.isTemplate)).toBe(true)
    // The Lambert copy comes first: it is the one the visitor lands on.
    const lambert = orgs.find((org) => org.slug.startsWith('menuiserie-lambert--'))
    expect(created.organizationIds[0]).toBe(lambert?.id)
    expect(lambert).toMatchObject({ name: 'Menuiserie Lambert', shortName: 'Lambert' })
    expect(instance?.purgedAt).toBeNull()
  })

  it('copies every business row, each carrying its new organization', async () => {
    const deps = await setup()

    const { organizationIds } = await createInstance(deps)

    for (const [index, templateId] of [LAMBERT_ORG_ID, MOREL_ORG_ID].entries()) {
      const copyId = organizationIds[index] ?? ''
      const template = await businessRows(db, [templateId])
      const copy = await businessRows(db, [copyId])
      for (const name of Object.keys(BUSINESS_TABLES) as (keyof typeof BUSINESS_TABLES)[]) {
        expect(copy[name], name).toHaveLength(template[name].length)
        expect(copy[name].every((row) => row.organizationId === copyId)).toBe(true)
      }
      expect(copy.quoteRequest).toHaveLength(7)
      expect(copy.quoteRequestStatusHistory.length).toBeGreaterThan(7)
      expect(copy.quoteRequestNote.length).toBeGreaterThan(0)
    }
    // Claire Martin's two photos, at Lambert.
    const lambert = await businessRows(db, [organizationIds[0] ?? ''])
    expect(lambert.quoteRequestPhoto).toHaveLength(2)
  })

  it('copies the files and points every copied key at them', async () => {
    const storage = new InMemoryStorage()
    const deps = await setup({ storage })

    const { organizationIds } = await createInstance(deps)

    for (const [index, templateId] of [LAMBERT_ORG_ID, MOREL_ORG_ID].entries()) {
      const copyId = organizationIds[index] ?? ''
      const templateKeys = storedKeys(storage, orgPrefix(templateId))
      expect(templateKeys.length).toBeGreaterThan(0)
      expect(storedKeys(storage, orgPrefix(copyId))).toEqual(
        templateKeys.map((key) => key.replace(orgPrefix(templateId), orgPrefix(copyId))),
      )

      const rows = await businessRows(db, [copyId])
      const keys = [
        ...rows.siteSettings.flatMap((row) => [row.heroPhotoKey, row.logoKey]),
        ...rows.service.map((row) => row.photoKey),
        ...rows.projectPhoto.map((row) => row.storageKey),
        ...rows.quoteRequestPhoto.map((row) => row.storageKey),
      ].filter((key) => typeof key === 'string')
      expect(keys.length).toBeGreaterThan(0)
      for (const key of keys) {
        expect(key.startsWith(orgPrefix(copyId))).toBe(true)
        expect(storage.files.has(key)).toBe(true)
      }
    }
  })

  it('moves the inbox so its newest request arrived two hours ago', async () => {
    const deps = await setup()
    const [template] = await db
      .select()
      .from(quoteRequest)
      .where(
        and(
          eq(quoteRequest.organizationId, LAMBERT_ORG_ID),
          eq(quoteRequest.reference, 'DEV-2026-0142'),
        ),
      )

    const { organizationIds } = await createInstance(deps)

    const [newest] = await db
      .select({ at: max(quoteRequest.createdAt) })
      .from(quoteRequest)
      .where(inArray(quoteRequest.organizationId, organizationIds))
    expect(newest?.at).toEqual(new Date(NOW.getTime() - 2 * HOUR))
    // One shift for every date, so the requests keep their order and spacing.
    const [copy] = await db
      .select()
      .from(quoteRequest)
      .where(
        and(
          eq(quoteRequest.organizationId, organizationIds[0] ?? ''),
          // The template's DEV-2026-0142, moved to 2027.
          eq(quoteRequest.reference, 'DEV-2027-0142'),
        ),
      )
    const shift = (copy?.createdAt.getTime() ?? 0) - (template?.createdAt.getTime() ?? 0)
    expect(copy?.consentAt.getTime()).toBe((template?.consentAt.getTime() ?? 0) + shift)
    const rows = await businessRows(db, organizationIds)
    const dates = Object.values(rows).flatMap((list) => list.flatMap(datesOf))
    expect(dates.length).toBeGreaterThan(50)
    for (const date of dates) expect(date.getTime()).toBeLessThanOrEqual(NOW.getTime())
  })

  it('gives each copied reference the year of its moved date, and the next request follows on', async () => {
    // Early January: the moved inbox straddles the new year.
    const now = new Date('2027-01-03T12:00:00Z')
    const deps = await setup({ now: () => now })
    const referencesOf = async (orgId: string) =>
      (
        await db
          .select({ reference: quoteRequest.reference, createdAt: quoteRequest.createdAt })
          .from(quoteRequest)
          .where(eq(quoteRequest.organizationId, orgId))
      ).map(({ reference, createdAt }) => ({ ...parseReference(reference), createdAt }))
    const templates = await referencesOf(LAMBERT_ORG_ID)

    const created = await createInstance(deps)

    const lambertId = created.organizationIds[0] ?? ''
    const copies = await referencesOf(lambertId)
    for (const copy of copies) expect(copy.year).toBe(referenceYear(copy.createdAt))
    expect(new Set(copies.map((copy) => copy.year))).toEqual(new Set([2026, 2027]))
    const sequences = (list: { sequence: number }[]) =>
      list.map((row) => row.sequence).sort((a, b) => a - b)
    expect(sequences(copies)).toEqual(sequences(templates))

    const lastOf2027 = Math.max(
      ...copies.filter((copy) => copy.year === 2027).map((copy) => copy.sequence),
    )
    const { reference } = await createQuoteRequest(
      deps,
      { id: lambertId, demoInstanceId: created.instanceId, name: 'Lambert', email: 'l@x.example' },
      quoteInput,
      [],
      { error: () => undefined },
    )
    expect(reference).toBe(formatReference(2027, lastOf2027 + 1))
  })

  it('creates an owner of both copies, who lands on the Lambert copy once signed in', async () => {
    const deps = await setup()

    const created = await createInstance(deps)

    const [owner] = await db.select().from(user).where(eq(user.email, created.userEmail))
    expect(created.userEmail).toBe(`julien.${created.key}@lambert.example`)
    const memberships = await db
      .select()
      .from(member)
      .where(eq(member.userId, owner?.id ?? ''))
    expect(memberships.map((row) => [row.organizationId, row.role]).sort()).toEqual(
      created.organizationIds.map((id) => [id, 'owner']).sort(),
    )

    const setCookie = await signInToInstance(deps, created)
    const session = await deps.auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader(setCookie) }),
    })
    expect(session?.user.id).toBe(owner?.id)
    expect(session?.session.activeOrganizationId).toBe(created.organizationIds[0])
  })

  it('gives each instance its own random password, never stored in clear', async () => {
    const deps = await setup()

    const first = await createInstance(deps)
    const second = await createInstance(deps)

    expect(first.password).not.toBe(second.password)
    // 16 random bytes, base64url.
    expect(first.password).toMatch(/^[\w-]{22}$/)
    const stored = await db.select({ password: account.password }).from(account)
    expect(stored).toHaveLength(2)
    for (const { password } of stored) {
      expect(password).not.toContain(first.password)
      expect(password).not.toContain(second.password)
    }
  })

  it('leaves the templates untouched and shares no row id between instances', async () => {
    const storage = new InMemoryStorage()
    const deps = await setup({ storage })
    const before = await templateSnapshot(db)
    const templateFiles = storedKeys(storage, 'orgs/')

    const first = await createInstance(deps)
    const second = await createInstance(deps)

    expect(await templateSnapshot(db)).toBe(before)
    for (const key of templateFiles) expect(storage.files.has(key)).toBe(true)
    const idsOf = async (orgIds: string[]) => {
      const rows = await businessRows(db, orgIds)
      // site_settings is keyed by its organization and has no id of its own.
      return Object.values(rows).flatMap((list) =>
        list.flatMap((row) => (typeof row.id === 'string' ? [row.id] : [])),
      )
    }
    const templateIds = new Set(await idsOf(TEMPLATE_ORG_IDS))
    const firstIds = await idsOf(first.organizationIds)
    const secondIds = new Set(await idsOf(second.organizationIds))
    expect(firstIds.length).toBeGreaterThan(0)
    for (const id of firstIds) {
      expect(secondIds.has(id)).toBe(false)
      expect(templateIds.has(id)).toBe(false)
    }
  })

  it('removes the user and the copied files when the copy fails', async () => {
    // Copies the first prefix, then fails on the second.
    class FailingStorage extends InMemoryStorage {
      private copies = 0
      override async copyPrefix(from: string, to: string): Promise<void> {
        await super.copyPrefix(from, to)
        this.copies += 1
        if (this.copies === 2) throw new Error('disk full')
      }
    }
    const storage = new FailingStorage()
    const deps = await setup({ storage })
    const before = await templateSnapshot(db)
    const templateFiles = storedKeys(storage, 'orgs/')

    await expect(createInstance(deps)).rejects.toThrow('disk full')

    expect(await db.select().from(user)).toEqual([])
    expect(await db.select().from(demoInstance)).toEqual([])
    expect(await db.$count(organization)).toBe(TEMPLATE_ORG_IDS.length)
    expect(await templateSnapshot(db)).toBe(before)
    expect(storedKeys(storage, 'orgs/')).toEqual(templateFiles)
  })
})

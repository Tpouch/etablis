import { randomBytes, randomUUID } from 'node:crypto'
import { TEMPLATE_SLUGS } from '@etabli/shared/demo'
import { formatReference, parseReference, referenceYear } from '@etabli/shared/reference'
import { demoSlug } from '@etabli/shared/slug'
import { eq, inArray, max } from 'drizzle-orm'
import type { PgInsertValue, PgTable } from 'drizzle-orm/pg-core'
import { templateOrgId } from '../../seed/seed'
import { createCredentialUser, signIn } from '../auth/users'
import type { Db } from '../db/client'
import {
  demoInstance,
  member,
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
} from '../db/schema'
import type { AppDeps } from '../deps'
import { orgPrefix } from '../storage/keys'
import { generateDemoKey } from './keys'

const HOUR = 60 * 60 * 1000
/** A demo is deleted at the latest 3 days after it starts (INSTRUCTION §4.5). */
export const DEMO_LIFETIME_MS = 72 * HOUR
/** How long ago the newest copied request arrived: the inbox opens on recent requests. */
const NEWEST_REQUEST_AGE_MS = 2 * HOUR
const DEMO_USER_NAME = 'Julien Lambert'

export interface CreatedInstance {
  instanceId: string
  key: string
  userEmail: string
  /** Returned once, to show to the visitor: only its hash is stored. */
  password: string
  expiresAt: Date
  /** The copies, in template order: the Lambert copy first. */
  organizationIds: string[]
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

interface Copy {
  templateId: string
  id: string
  slug: string
  instanceId: string
  /** Milliseconds added to every copied date. */
  shift: number
}

/**
 * Starts a demo instance: a private copy of every template business, owned by a new user.
 *
 * The rows are copied in one transaction, and the files under each copy's own prefix before it
 * commits. Better Auth creates the user on its own connection, outside that transaction, so a
 * failure deletes the user and the copied files by hand.
 */
export async function createInstance(
  deps: Pick<AppDeps, 'db' | 'auth' | 'storage' | 'now'>,
): Promise<CreatedInstance> {
  const { db, storage } = deps
  const now = deps.now()
  const key = generateDemoKey()
  const instanceId = randomUUID()
  const userEmail = `julien.${key}@lambert.example`
  // Random per instance: the key is public, so it must never be enough to sign in.
  const password = randomBytes(16).toString('base64url')
  const expiresAt = new Date(now.getTime() + DEMO_LIFETIME_MS)

  const { userId } = await createCredentialUser(deps, {
    email: userEmail,
    password,
    name: DEMO_USER_NAME,
  })
  const copies = TEMPLATE_SLUGS.map((slug) => ({
    templateId: templateOrgId(slug),
    id: randomUUID(),
    slug: demoSlug(slug, key),
  }))
  const copiedPrefixes: string[] = []
  try {
    await db.transaction(async (tx) => {
      await tx.insert(demoInstance).values({
        id: instanceId,
        key,
        userId,
        expiresAt,
        lastSeenAt: now,
        createdAt: now,
      })
      const shift = await dateShift(
        tx,
        copies.map((copy) => copy.templateId),
        now,
      )
      for (const copy of copies) {
        await copyOrganization(tx, { ...copy, instanceId, shift })
        // `addMember` takes the database, not a transaction.
        await tx.insert(member).values({
          id: randomUUID(),
          organizationId: copy.id,
          userId,
          role: 'owner',
          createdAt: now,
        })
      }
      for (const copy of copies) {
        copiedPrefixes.push(orgPrefix(copy.id))
        await storage.copyPrefix(orgPrefix(copy.templateId), orgPrefix(copy.id))
      }
    })
  } catch (error) {
    for (const prefix of copiedPrefixes) await storage.deletePrefix(prefix)
    await db.delete(user).where(eq(user.id, userId))
    throw error
  }
  const organizationIds = copies.map((copy) => copy.id)
  return { instanceId, key, userEmail, password, expiresAt, organizationIds }
}

/**
 * Signs the instance's user in, on the Lambert copy. Returns the `Set-Cookie` headers to forward
 * to the browser.
 */
export async function signInToInstance(
  deps: Pick<AppDeps, 'auth'>,
  instance: Pick<CreatedInstance, 'userEmail' | 'password' | 'organizationIds'>,
): Promise<string[]> {
  const { setCookie } = await signIn(deps, instance.userEmail, instance.password)
  const { headers } = await deps.auth.api.setActiveOrganization({
    headers: new Headers({ cookie: setCookie.map((value) => value.split(';')[0]).join('; ') }),
    body: { organizationId: instance.organizationIds[0] },
    returnHeaders: true,
  })
  return [...setCookie, ...headers.getSetCookie()]
}

/**
 * The seed dates its requests around a fixed epoch. Every copied date moves by the same amount,
 * so the newest request arrived a couple of hours ago, however long after the seed the demo runs.
 */
async function dateShift(tx: Tx, templateIds: string[], now: Date): Promise<number> {
  const [newest] = await tx
    .select({ at: max(quoteRequest.createdAt) })
    .from(quoteRequest)
    .where(inArray(quoteRequest.organizationId, templateIds))
  if (!newest?.at) return 0
  return now.getTime() - NEWEST_REQUEST_AGE_MS - newest.at.getTime()
}

async function copyOrganization(tx: Tx, copy: Copy): Promise<void> {
  const { templateId, id: orgId } = copy
  const [template] = await tx.select().from(organization).where(eq(organization.id, templateId))
  if (!template) throw new Error(`Template ${templateId} is missing: run the seed first.`)

  const ids = new Map<string, string>()
  /** The copy's id for a template row id, the same for every row that references it. */
  const idOf = (templateRowId: string): string => {
    let copied = ids.get(templateRowId)
    if (!copied) {
      copied = randomUUID()
      ids.set(templateRowId, copied)
    }
    return copied
  }
  const at = (date: Date): Date => new Date(date.getTime() + copy.shift)
  const atOrNull = (date: Date | null): Date | null => (date === null ? null : at(date))
  const keyOf = (key: string): string => rekey(key, templateId, orgId)
  const keyOrNull = (key: string | null): string | null => (key === null ? null : keyOf(key))
  /** The fields every copied row changes: its id, its organization and its creation date. */
  const own = <T extends { id: string; createdAt: Date }>(row: T) => ({
    ...row,
    id: idOf(row.id),
    organizationId: orgId,
    createdAt: at(row.createdAt),
  })
  await tx.insert(organization).values({
    ...template,
    id: orgId,
    slug: copy.slug,
    isTemplate: false,
    demoInstanceId: copy.instanceId,
    createdAt: at(template.createdAt),
  })

  const settings = await tx
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.organizationId, templateId))
  await insertAll(
    tx,
    siteSettings,
    settings.map((row) => ({
      ...row,
      organizationId: orgId,
      logoKey: keyOrNull(row.logoKey),
      heroPhotoKey: keyOrNull(row.heroPhotoKey),
      createdAt: at(row.createdAt),
      updatedAt: at(row.updatedAt),
    })),
  )

  const services = await tx.select().from(service).where(eq(service.organizationId, templateId))
  await insertAll(
    tx,
    service,
    services.map((row) => ({ ...own(row), photoKey: keyOrNull(row.photoKey) })),
  )

  const projects = await tx.select().from(project).where(eq(project.organizationId, templateId))
  await insertAll(tx, project, projects.map(own))

  const projectPhotos = await tx
    .select()
    .from(projectPhoto)
    .where(eq(projectPhoto.organizationId, templateId))
  await insertAll(
    tx,
    projectPhoto,
    projectPhotos.map((row) => ({
      ...own(row),
      projectId: idOf(row.projectId),
      storageKey: keyOf(row.storageKey),
    })),
  )

  const requests = await tx
    .select()
    .from(quoteRequest)
    .where(eq(quoteRequest.organizationId, templateId))
  await insertAll(
    tx,
    quoteRequest,
    requests.map((row) => ({
      ...own(row),
      reference: movedReference(row.reference, at(row.createdAt)),
      serviceId: row.serviceId === null ? null : idOf(row.serviceId),
      consentAt: at(row.consentAt),
      readAt: atOrNull(row.readAt),
    })),
  )

  const requestPhotos = await tx
    .select()
    .from(quoteRequestPhoto)
    .where(eq(quoteRequestPhoto.organizationId, templateId))
  await insertAll(
    tx,
    quoteRequestPhoto,
    requestPhotos.map((row) => ({
      ...own(row),
      quoteRequestId: idOf(row.quoteRequestId),
      storageKey: keyOf(row.storageKey),
    })),
  )

  const notes = await tx
    .select()
    .from(quoteRequestNote)
    .where(eq(quoteRequestNote.organizationId, templateId))
  await insertAll(
    tx,
    quoteRequestNote,
    notes.map((row) => ({ ...own(row), quoteRequestId: idOf(row.quoteRequestId) })),
  )

  const history = await tx
    .select()
    .from(quoteRequestStatusHistory)
    .where(eq(quoteRequestStatusHistory.organizationId, templateId))
  await insertAll(
    tx,
    quoteRequestStatusHistory,
    history.map((row) => ({ ...own(row), quoteRequestId: idOf(row.quoteRequestId) })),
  )
}

/**
 * A copied reference, in the year of its moved date: the inbox would otherwise list a request of
 * this year as `DEV-<seed year>-…`. Its sequence is kept, so the references stay unique, and the
 * next request takes the number after the highest of its year, as it would for any business.
 */
function movedReference(reference: string, createdAt: Date): string {
  return formatReference(referenceYear(createdAt), parseReference(reference).sequence)
}

/**
 * The same file under the copy's prefix: `orgs/<templateId>/...` becomes `orgs/<copyId>/...`,
 * hashed name kept. The database refuses a key outside its row's organization.
 */
function rekey(key: string, templateId: string, copyId: string): string {
  const prefix = orgPrefix(templateId)
  if (!key.startsWith(prefix)) throw new Error(`Storage key outside its organization: ${key}`)
  return orgPrefix(copyId) + key.slice(prefix.length)
}

// Drizzle refuses an insert without rows.
async function insertAll<T extends PgTable>(
  tx: Tx,
  table: T,
  rows: PgInsertValue<T>[],
): Promise<void> {
  if (rows.length > 0) await tx.insert(table).values(rows)
}

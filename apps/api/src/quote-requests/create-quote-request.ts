import { randomInt, randomUUID } from 'node:crypto'
import type { QuoteRequestCreate } from '@etabli/shared/quote-request'
import { formatReference, referenceYear } from '@etabli/shared/reference'
import { and, eq, like, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import {
  demoInstance,
  quoteRequest,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  service,
} from '../db/schema'
import type { AppDeps } from '../deps'
import { buildQuoteMails } from '../mail/quote-mails'
import type { Db, Tx } from '../db/client'
import { type ProcessedImage, processImage } from '../storage/images'
import { hashedName, privateKey } from '../storage/keys'

/** The business receiving a request. `email` is the site's contact address. */
export interface QuoteRequestOrganization {
  id: string
  demoInstanceId: string | null
  name: string
  email: string
}

/** The `serviceId` of a request is not a visible service of the organization. */
export class UnknownServiceError extends Error {
  constructor() {
    super('Choisissez un type de travaux proposé par cette entreprise.')
    this.name = 'UnknownServiceError'
  }
}

/** A request checked against its organization, with its photos ready to store. */
export interface ValidQuoteRequest {
  /** The service title when a service is chosen, read on the server; the typed text otherwise. */
  workType: string
  images: ProcessedImage[]
}

/**
 * Checks a request against the organization and processes its photos, storing nothing. Throws
 * `UnknownServiceError` unless `serviceId` is a visible service of the organization, or the
 * errors of `processImage` for a photo it refuses.
 */
export async function validateQuoteRequest(
  { db }: Pick<AppDeps, 'db'>,
  organizationId: string,
  input: QuoteRequestCreate,
  photos: Buffer[],
): Promise<ValidQuoteRequest> {
  const workType =
    input.serviceId === null
      ? input.workType
      : await serviceTitle(db, organizationId, input.serviceId)
  const images = await Promise.all(photos.map((bytes) => processImage(bytes)))
  return { workType, images }
}

/**
 * A reference that looks real, for an answer that records nothing: the year at `now` and a random
 * sequence. It reads nothing, so it tells nobody how many requests a business receives.
 */
export function decoyReference(now: Date): string {
  return formatReference(referenceYear(now), randomInt(1, 10_000))
}

/**
 * Records a quote request sent from an organization's showcase site, with its photos, then mails
 * the customer and the business. The reference is the next of the organization's sequence for the
 * year: a transaction-scoped advisory lock on the organization makes two concurrent requests take
 * one number each. A mail that fails is logged; the request stays recorded.
 *
 * A `submissionId` already recorded is a retry whose first answer was lost: it gets the reference
 * of the recorded request, and nothing is stored or mailed again.
 *
 * Throws `UnknownServiceError`, or the errors of `processImage` for a photo it refuses, before
 * anything is stored.
 */
export async function createQuoteRequest(
  deps: AppDeps,
  org: QuoteRequestOrganization,
  input: QuoteRequestCreate,
  photos: Buffer[],
  log: Pick<FastifyBaseLogger, 'error'>,
): Promise<{ id: string; reference: string }> {
  const { db, storage } = deps
  const { workType, images } = await validateQuoteRequest(deps, org.id, input, photos)

  const id = randomUUID()
  const now = deps.now()
  const year = referenceYear(now)
  const files = images.map((image, index) => ({
    key: privateKey(org.id, 'requests', id, hashedName(String(index + 1), image.bytes)),
    image,
  }))

  const removeFiles = async () => {
    try {
      await storage.deletePrefix(`${privateKey(org.id, 'requests', id)}/`)
    } catch (error) {
      // Logged only: it must not hide why the request was not saved.
      log.error({ err: error, id }, 'Photos of an unsaved quote request not deleted')
    }
  }

  let saved: { id: string; reference: string; isRetry: boolean }
  try {
    // Files first: a row never points at a missing file.
    for (const { key, image } of files) await storage.put(key, image.bytes, image.mime)
    saved = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${org.id}))`)
      const sent = await findSubmission(tx, org.id, input.submissionId)
      if (sent) return { ...sent, isRetry: true }
      // The business may have removed the service since the check above. The lock keeps it until
      // the request that references it is saved.
      if (input.serviceId !== null) await lockService(tx, org.id, input.serviceId)
      const next = await nextReference(tx, org.id, year)

      await tx.insert(quoteRequest).values({
        id,
        organizationId: org.id,
        reference: next,
        serviceId: input.serviceId,
        workType,
        description: input.description,
        commune: input.commune,
        budget: input.budget,
        timeframe: input.timeframe,
        timeframeDepends: input.timeframeDependsOnOtherWork,
        name: input.name,
        email: input.email,
        phone: input.phone,
        contactPreference: input.contactPreference,
        submissionId: input.submissionId,
        status: 'new',
        consentAt: now,
        createdAt: now,
      })
      await tx.insert(quoteRequestStatusHistory).values({
        organizationId: org.id,
        quoteRequestId: id,
        previousStatus: null,
        newStatus: 'new',
        authorId: null,
        createdAt: now,
      })
      if (files.length > 0) {
        await tx.insert(quoteRequestPhoto).values(
          files.map(({ key, image }) => ({
            organizationId: org.id,
            quoteRequestId: id,
            storageKey: key,
            sizeBytes: image.bytes.length,
            mime: image.mime,
            createdAt: now,
          })),
        )
      }
      return { id, reference: next, isRetry: false }
    })
  } catch (error) {
    await removeFiles()
    throw error
  }
  const { reference } = saved
  if (saved.isRetry) {
    await removeFiles()
    return { id: saved.id, reference }
  }

  await sendMails(deps, org, input, { reference, workType, photoCount: files.length }, log)
  return { id, reference }
}

/** The request recorded by an earlier attempt. Call it under the organization's lock. */
async function findSubmission(
  tx: Tx,
  organizationId: string,
  submissionId: string | undefined,
): Promise<{ id: string; reference: string } | undefined> {
  if (submissionId === undefined) return undefined
  const [found] = await tx
    .select({ id: quoteRequest.id, reference: quoteRequest.reference })
    .from(quoteRequest)
    .where(
      and(
        eq(quoteRequest.organizationId, organizationId),
        eq(quoteRequest.submissionId, submissionId),
      ),
    )
  return found
}

/** The organization's next reference for `year`. Call it under the organization's lock. */
async function nextReference(tx: Tx, organizationId: string, year: number): Promise<string> {
  const [last] = await tx
    .select({
      sequence: sql<number>`coalesce(max(split_part(${quoteRequest.reference}, '-', 3)::int), 0)`,
    })
    .from(quoteRequest)
    .where(
      and(
        eq(quoteRequest.organizationId, organizationId),
        // `DEV-<year>-<sequence>`, as `formatReference` writes it.
        like(quoteRequest.reference, `DEV-${String(year)}-%`),
      ),
    )
  return formatReference(year, (last?.sequence ?? 0) + 1)
}

/** Keeps a visible service from being deleted during the transaction, or throws if it is gone. */
async function lockService(tx: Tx, organizationId: string, serviceId: string): Promise<void> {
  const [locked] = await tx
    .select({ id: service.id })
    .from(service)
    .where(visibleService(organizationId, serviceId))
    .for('key share')
  if (!locked) throw new UnknownServiceError()
}

const visibleService = (organizationId: string, serviceId: string) =>
  and(
    eq(service.organizationId, organizationId),
    eq(service.id, serviceId),
    eq(service.visible, true),
  )

async function serviceTitle(db: Db, organizationId: string, serviceId: string): Promise<string> {
  const [found] = await db
    .select({ title: service.title })
    .from(service)
    .where(visibleService(organizationId, serviceId))
  if (!found) throw new UnknownServiceError()
  return found.title
}

/** Sends both mails, each on its own: one failing is logged and does not stop the other. */
async function sendMails(
  deps: AppDeps,
  org: QuoteRequestOrganization,
  input: QuoteRequestCreate,
  request: { reference: string; workType: string; photoCount: number },
  log: Pick<FastifyBaseLogger, 'error'>,
): Promise<void> {
  const fail = (error: unknown) => {
    log.error({ err: error, reference: request.reference }, 'Quote request mail failed')
  }
  let demoKey: string | null
  try {
    demoKey = await demoKeyOf(deps, org)
  } catch (error) {
    fail(error)
    return
  }
  const mails = buildQuoteMails(
    {
      ...request,
      businessName: org.name,
      description: input.description,
      commune: input.commune,
      budget: input.budget,
      timeframe: input.timeframe,
      timeframeDependsOnOtherWork: input.timeframeDependsOnOtherWork,
      name: input.name,
      email: input.email,
      phone: input.phone,
      contactPreference: input.contactPreference,
    },
    { businessEmail: org.email, demoKey },
  )
  const results = await Promise.allSettled(mails.map((mail) => deps.mailer.send(mail)))
  for (const result of results) if (result.status === 'rejected') fail(result.reason)
}

/** The key of the organization's demo instance, `null` outside demo mode. */
async function demoKeyOf({ db }: AppDeps, org: QuoteRequestOrganization): Promise<string | null> {
  if (org.demoInstanceId === null) return null
  const [instance] = await db
    .select({ key: demoInstance.key })
    .from(demoInstance)
    .where(eq(demoInstance.id, org.demoInstanceId))
  // Never fall back to the real addresses for a demo organization.
  if (!instance) throw new Error(`Demo instance ${org.demoInstanceId} not found`)
  return instance.key
}

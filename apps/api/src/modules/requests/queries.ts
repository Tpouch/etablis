import type { QuoteStatus } from '@etabli/shared/enums'
import {
  type CountsByStatus,
  REQUESTS_PAGE_SIZE,
  type RequestDetail,
  type RequestList,
  type RequestListItem,
  type RequestListQuery,
} from '@etabli/shared/requests'
import { canTransition } from '@etabli/shared/status'
import { and, asc, count, desc, eq, ilike, isNull, or, type SQL } from 'drizzle-orm'
import type { Db } from '../../db/client'
import {
  quoteRequest,
  quoteRequestNote,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  user,
} from '../../db/schema'

// Every query below filters by `organization_id`: a request of another organization reads as missing.

/** `value` for a `LIKE` pattern, with its wildcards and the escape character taken literally. */
const escapeLike = (value: string) => value.replaceAll(/[\\%_]/g, String.raw`\$&`)

function matches(q: string | undefined): SQL | undefined {
  if (!q) return undefined
  const pattern = `%${escapeLike(q)}%`
  return or(
    ilike(quoteRequest.name, pattern),
    ilike(quoteRequest.reference, pattern),
    ilike(quoteRequest.commune, pattern),
    ilike(quoteRequest.workType, pattern),
  )
}

/** Columns of a `RequestListItem`, for a select on `quote_request`. */
function listItemColumns(db: Db) {
  return {
    id: quoteRequest.id,
    reference: quoteRequest.reference,
    workType: quoteRequest.workType,
    commune: quoteRequest.commune,
    name: quoteRequest.name,
    status: quoteRequest.status,
    createdAt: quoteRequest.createdAt,
    readAt: quoteRequest.readAt,
    photoCount: db.$count(
      quoteRequestPhoto,
      and(
        eq(quoteRequestPhoto.organizationId, quoteRequest.organizationId),
        eq(quoteRequestPhoto.quoteRequestId, quoteRequest.id),
      ),
    ),
  }
}

type ListItemRow = Omit<RequestListItem, 'createdAt' | 'unread'> & {
  createdAt: Date
  readAt: Date | null
}

function toListItem(row: ListItemRow): RequestListItem {
  return {
    id: row.id,
    reference: row.reference,
    workType: row.workType,
    commune: row.commune,
    name: row.name,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    unread: row.readAt === null,
    photoCount: row.photoCount,
  }
}

/** Requests of the organization matching `where`, newest first. */
export async function listItems(
  db: Db,
  organizationId: string,
  options: { where?: SQL; limit: number; offset?: number },
): Promise<RequestListItem[]> {
  const rows = await db
    .select(listItemColumns(db))
    .from(quoteRequest)
    .where(and(eq(quoteRequest.organizationId, organizationId), options.where))
    .orderBy(desc(quoteRequest.createdAt), desc(quoteRequest.id))
    .limit(options.limit)
    .offset(options.offset ?? 0)
  return rows.map(toListItem)
}

/** Number of requests of the organization matching `where`, for every status. */
export async function countByStatus(
  db: Db,
  organizationId: string,
  where?: SQL,
): Promise<CountsByStatus> {
  const rows = await db
    .select({ status: quoteRequest.status, count: count() })
    .from(quoteRequest)
    .where(and(eq(quoteRequest.organizationId, organizationId), where))
    .groupBy(quoteRequest.status)
  const counts: CountsByStatus = { new: 0, in_progress: 0, quote_sent: 0, won: 0, lost: 0 }
  for (const row of rows) counts[row.status] = row.count
  return counts
}

/** One page of the inbox, with the counts of the status tabs and of the unread requests. */
export async function listRequests(
  db: Db,
  organizationId: string,
  { status, q, page }: RequestListQuery,
): Promise<RequestList> {
  const search = matches(q)
  const [items, countsByStatus, unreadCount] = await Promise.all([
    listItems(db, organizationId, {
      where: and(search, status ? eq(quoteRequest.status, status) : undefined),
      limit: REQUESTS_PAGE_SIZE,
      offset: (page - 1) * REQUESTS_PAGE_SIZE,
    }),
    countByStatus(db, organizationId, search),
    db.$count(
      quoteRequest,
      and(eq(quoteRequest.organizationId, organizationId), isNull(quoteRequest.readAt)),
    ),
  ])
  const total = status
    ? countsByStatus[status]
    : Object.values(countsByStatus).reduce((sum, n) => sum + n, 0)
  return { items, total, countsByStatus, unreadCount }
}

const byIdInOrganization = (organizationId: string, id: string) =>
  and(eq(quoteRequest.organizationId, organizationId), eq(quoteRequest.id, id))

/** Sets `read_at` the first time the request is opened; a later opening keeps the first date. */
export async function markRequestRead(
  db: Db,
  organizationId: string,
  id: string,
  now: Date,
): Promise<void> {
  await db
    .update(quoteRequest)
    .set({ readAt: now })
    .where(and(byIdInOrganization(organizationId, id), isNull(quoteRequest.readAt)))
}

/** The request with its photos, notes and status history, oldest first; `null` when missing. */
export async function loadRequestDetail(
  db: Db,
  organizationId: string,
  id: string,
): Promise<RequestDetail | null> {
  const [request] = await db
    .select()
    .from(quoteRequest)
    .where(byIdInOrganization(organizationId, id))
  if (!request) return null

  const [photos, notes, history] = await Promise.all([
    db
      .select({ id: quoteRequestPhoto.id })
      .from(quoteRequestPhoto)
      .where(
        and(
          eq(quoteRequestPhoto.organizationId, organizationId),
          eq(quoteRequestPhoto.quoteRequestId, id),
        ),
      )
      .orderBy(asc(quoteRequestPhoto.createdAt), asc(quoteRequestPhoto.storageKey)),
    db
      .select({
        id: quoteRequestNote.id,
        authorName: user.name,
        content: quoteRequestNote.content,
        createdAt: quoteRequestNote.createdAt,
      })
      .from(quoteRequestNote)
      .leftJoin(user, eq(user.id, quoteRequestNote.authorId))
      .where(
        and(
          eq(quoteRequestNote.organizationId, organizationId),
          eq(quoteRequestNote.quoteRequestId, id),
        ),
      )
      .orderBy(asc(quoteRequestNote.createdAt), asc(quoteRequestNote.id)),
    db
      .select({
        id: quoteRequestStatusHistory.id,
        previousStatus: quoteRequestStatusHistory.previousStatus,
        newStatus: quoteRequestStatusHistory.newStatus,
        authorName: user.name,
        createdAt: quoteRequestStatusHistory.createdAt,
      })
      .from(quoteRequestStatusHistory)
      .leftJoin(user, eq(user.id, quoteRequestStatusHistory.authorId))
      .where(
        and(
          eq(quoteRequestStatusHistory.organizationId, organizationId),
          eq(quoteRequestStatusHistory.quoteRequestId, id),
        ),
      )
      .orderBy(asc(quoteRequestStatusHistory.createdAt), asc(quoteRequestStatusHistory.id)),
  ])

  return {
    ...toListItem({ ...request, photoCount: photos.length }),
    description: request.description,
    budget: request.budget,
    timeframe: request.timeframe,
    timeframeDependsOnOtherWork: request.timeframeDepends,
    email: request.email,
    phone: request.phone,
    contactPreference: request.contactPreference,
    consentAt: request.consentAt.toISOString(),
    photos: photos.map((photo) => ({
      id: photo.id,
      url: `/api/app/requests/${id}/photos/${photo.id}`,
    })),
    notes: notes.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() })),
    history: history.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })),
  }
}

/**
 * Moves the request to `status` and records the change and its author, if the workflow allows it.
 * The row is locked first, so two concurrent changes cannot both start from the same status.
 */
export function changeRequestStatus(
  db: Db,
  organizationId: string,
  id: string,
  change: { status: QuoteStatus; authorId: string },
): Promise<'changed' | 'not_found' | 'invalid_transition'> {
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select({ status: quoteRequest.status })
      .from(quoteRequest)
      .where(byIdInOrganization(organizationId, id))
      .for('update')
    if (!request) return 'not_found'
    if (!canTransition(request.status, change.status)) return 'invalid_transition'

    await tx
      .update(quoteRequest)
      .set({ status: change.status })
      .where(byIdInOrganization(organizationId, id))
    await tx.insert(quoteRequestStatusHistory).values({
      organizationId,
      quoteRequestId: id,
      previousStatus: request.status,
      newStatus: change.status,
      authorId: change.authorId,
    })
    return 'changed'
  })
}

/** Adds a note to the request; `false` when the request does not exist in the organization. */
export async function addRequestNote(
  db: Db,
  organizationId: string,
  id: string,
  note: { authorId: string; content: string },
): Promise<boolean> {
  const [request] = await db
    .select({ id: quoteRequest.id })
    .from(quoteRequest)
    .where(byIdInOrganization(organizationId, id))
  if (!request) return false
  await db.insert(quoteRequestNote).values({ organizationId, quoteRequestId: id, ...note })
  return true
}

/** The storage key of a photo of the request, as stored in its row; `null` when missing. */
export async function findRequestPhotoKey(
  db: Db,
  organizationId: string,
  requestId: string,
  photoId: string,
): Promise<string | null> {
  const [photo] = await db
    .select({ storageKey: quoteRequestPhoto.storageKey })
    .from(quoteRequestPhoto)
    .where(
      and(
        eq(quoteRequestPhoto.organizationId, organizationId),
        eq(quoteRequestPhoto.quoteRequestId, requestId),
        eq(quoteRequestPhoto.id, photoId),
      ),
    )
  return photo?.storageKey ?? null
}

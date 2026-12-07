import {
  type CountsByStatus,
  REQUESTS_PAGE_SIZE,
  type RequestList,
  type RequestListItem,
  type RequestListQuery,
} from '@etabli/shared/requests'
import { and, count, desc, eq, ilike, or, type SQL } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { quoteRequest, quoteRequestPhoto } from '../../db/schema'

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

function toListItem({ readAt, createdAt, ...row }: ListItemRow): RequestListItem {
  return { ...row, createdAt: createdAt.toISOString(), unread: readAt === null }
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

/** One page of the inbox, with the counts of the status tabs. */
export async function listRequests(
  db: Db,
  organizationId: string,
  { status, q, page }: RequestListQuery,
): Promise<RequestList> {
  const search = matches(q)
  const [items, countsByStatus] = await Promise.all([
    listItems(db, organizationId, {
      where: and(search, status ? eq(quoteRequest.status, status) : undefined),
      limit: REQUESTS_PAGE_SIZE,
      offset: (page - 1) * REQUESTS_PAGE_SIZE,
    }),
    countByStatus(db, organizationId, search),
  ])
  const total = status
    ? countsByStatus[status]
    : Object.values(countsByStatus).reduce((sum, n) => sum + n, 0)
  return { items, total, countsByStatus }
}

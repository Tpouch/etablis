import type { QuoteStatus } from '@etabli/shared/enums'

import { INBOX_PATH } from './nav'

export type InboxFilters = { status?: QuoteStatus; q?: string; page?: number }

/** The query string of a page of the inbox, for its URL and for the API: both read the same one. */
export function inboxQuery({ status, q, page = 1 }: InboxFilters): string {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (q) params.set('q', q)
  if (page > 1) params.set('page', String(page))
  return params.size === 0 ? '' : `?${params.toString()}`
}

export function inboxPath(filters: InboxFilters): string {
  return `${INBOX_PATH}${inboxQuery(filters)}`
}

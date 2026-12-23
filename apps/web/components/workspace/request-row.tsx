import type { RequestListItem } from '@etabli/shared/requests'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { formatShortDate } from '../../lib/format-date'
import { StatusBadge } from '../ui/status-badge'
import { UnreadMarker } from './unread-marker'

/** The columns of a row, shared with the header above the rows. */
export const REQUEST_ROW_GRID =
  'grid grid-cols-[8px_minmax(0,1.4fr)_minmax(0,1fr)_132px_104px_120px_20px] items-center gap-x-5 px-5'

export function photoCountLabel(count: number): string {
  return `${String(count)} photo${count > 1 ? 's' : ''}`
}

/** A request in the inbox, on a wide screen (Figma 8:211). The whole row is the link. */
export function RequestRow({ request }: Readonly<{ request: RequestListItem }>) {
  return (
    <Link
      href={`/app/demandes/${encodeURIComponent(request.id)}`}
      // Reading a request marks it as read: only an actual visit may do that.
      prefetch={false}
      className={`${REQUEST_ROW_GRID} py-4 transition-colors hover:bg-surface`}
    >
      <span className="flex">{request.unread && <UnreadMarker />}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-label-m">{request.name}</span>
        <span className="truncate text-body-s text-text-secondary">{request.workType}</span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 text-body-s text-text-secondary">
        <span className="truncate">{request.commune}</span>
        {request.photoCount > 0 && <span>{photoCountLabel(request.photoCount)}</span>}
      </span>
      <span className="font-mono text-[0.8125rem]">{request.reference}</span>
      <time dateTime={request.createdAt} className="text-[0.8125rem] text-text-secondary">
        {formatShortDate(request.createdAt)}
      </time>
      <span className="flex">
        <StatusBadge status={request.status} />
      </span>
      <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  )
}

import type { RequestListItem } from '@etabli/shared/requests'
import Link from 'next/link'

import { formatShortDate } from '../../lib/format-date'
import { StatusBadge } from '../ui/status-badge'
import { photoCountLabel } from './request-row'
import { UnreadMarker } from './unread-marker'

/** A request in the inbox, on a narrow screen. The whole card is the link. */
export function RequestCard({ request }: Readonly<{ request: RequestListItem }>) {
  return (
    <Link
      href={`/app/demandes/${encodeURIComponent(request.id)}`}
      // Reading a request marks it as read: only an actual visit may do that.
      prefetch={false}
      className="flex h-full flex-col gap-2.5 border border-border-subtle bg-elevated p-4 transition-colors hover:border-border-strong"
    >
      <span className="flex items-center gap-2">
        {request.unread && <UnreadMarker />}
        <span className="min-w-0 flex-1 truncate text-label-m">{request.name}</span>
        <time
          dateTime={request.createdAt}
          className="shrink-0 text-[0.8125rem] text-text-secondary"
        >
          {formatShortDate(request.createdAt)}
        </time>
      </span>
      <span className="text-label-s">{request.workType}</span>
      <span className="text-body-s text-text-secondary">
        {request.commune}
        {request.photoCount > 0 && `, ${photoCountLabel(request.photoCount)}`}
      </span>
      <span className="mt-auto flex items-center justify-between gap-3">
        <StatusBadge status={request.status} />
        <span className="font-mono text-[0.8125rem]">{request.reference}</span>
      </span>
    </Link>
  )
}

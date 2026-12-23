import type { RequestDetail } from '@etabli/shared/requests'
import { STATUS_LABELS } from '@etabli/shared/labels'
import { Activity } from 'lucide-react'

import { formatDateTime } from '../../lib/format-date'
import { authorLabel } from './author-label'

type HistoryEntry = RequestDetail['history'][number]

/** What happened, and who did it. Nobody in the business makes a request arrive. */
function describeEntry({ previousStatus, newStatus, authorName, createdAt }: HistoryEntry) {
  const date = formatDateTime(createdAt)
  if (previousStatus === null) {
    return { event: 'Demande reçue via le site vitrine', meta: capitalize(date) }
  }
  return {
    event: `Statut : ${STATUS_LABELS[previousStatus]} → ${STATUS_LABELS[newStatus]}`,
    meta: `${authorLabel(authorName)}, ${date}`,
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The status changes of a request, newest first (Figma 8:240). */
export function Timeline({ history }: Readonly<{ history: readonly HistoryEntry[] }>) {
  // The API sends the oldest first. Reversed before the sort, so that entries of the same instant
  // are newest first too.
  const entries = history.toReversed().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <ol className="flex flex-col gap-4">
      {entries.map((entry) => {
        const { event, meta } = describeEntry(entry)
        return (
          <li key={entry.id} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center">
              <Activity size={14} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="flex flex-col gap-0.5 pt-1">
              <span className="text-label-s">{event}</span>
              <time dateTime={entry.createdAt} className="text-body-s text-text-secondary">
                {meta}
              </time>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

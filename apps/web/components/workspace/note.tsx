import type { RequestDetail } from '@etabli/shared/requests'
import { FileText } from 'lucide-react'

import { formatDateTime } from '../../lib/format-date'
import { authorLabel } from './author-label'

/** An internal note, which the customer never sees (Figma 8:248). */
export function Note({ note }: Readonly<{ note: RequestDetail['notes'][number] }>) {
  return (
    <article className="flex flex-col gap-2 bg-sunken p-4">
      <p className="flex items-center gap-2 text-label-s text-text-secondary">
        <FileText size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
        <time dateTime={note.createdAt}>
          {authorLabel(note.authorName)}, {formatDateTime(note.createdAt)}
        </time>
      </p>
      <p className="text-body-s break-words whitespace-pre-line">{note.content}</p>
    </article>
  )
}

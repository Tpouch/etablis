import type { DemoMailSummary } from '@etabli/shared/demo'
import Link from 'next/link'

import { formatShortDate } from '../../lib/format-date'
import { DEMO_MAILBOX } from './nav'

export type MailListProps = { mails: readonly DemoMailSummary[]; selectedId: string }

/** The mails of the demo, newest first (Figma 28:1611). On a phone, a link scrolls to the mail. */
export function MailList({ mails, selectedId }: Readonly<MailListProps>) {
  return (
    <nav aria-label="Emails reçus">
      <ul className="flex flex-col gap-1 border border-border-subtle bg-elevated p-2">
        {mails.map(({ id, from, to, subject, snippet, createdAt }) => (
          <li key={id}>
            <Link
              href={`${DEMO_MAILBOX.href}?mail=${encodeURIComponent(id)}#message`}
              aria-current={id === selectedId ? 'true' : undefined}
              className="flex flex-col gap-1.5 p-4 transition-colors hover:bg-surface aria-[current]:bg-sunken"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-label-m">{from.name || from.address}</span>
                <time
                  dateTime={createdAt}
                  className="shrink-0 text-[0.8125rem] text-text-secondary"
                >
                  {formatShortDate(createdAt)}
                </time>
              </span>
              <span className="text-body-m break-words">{subject}</span>
              <span className="truncate text-[0.8125rem] text-text-secondary">
                À {to.map(({ address }) => address).join(', ')}
              </span>
              <span className="line-clamp-2 text-body-s text-text-secondary">{snippet}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

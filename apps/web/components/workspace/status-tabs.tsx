import { QUOTE_STATUSES, type QuoteStatus } from '@etabli/shared/enums'
import type { CountsByStatus } from '@etabli/shared/requests'
import Link from 'next/link'

import { inboxPath } from './inbox-path'
import { STATUS_GROUP_LABELS } from './status-group-labels'

export type StatusTabsProps = {
  current: QuoteStatus | undefined
  /** The search in progress, which the counts follow and the links keep. */
  q: string | undefined
  counts: CountsByStatus
}

/** The inbox by status, with the number of requests in each (Figma 25:654). */
export function StatusTabs({ current, q, counts }: Readonly<StatusTabsProps>) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const tabs = [
    { status: undefined, label: 'Toutes', count: total },
    ...QUOTE_STATUSES.map((status) => ({
      status,
      label: STATUS_GROUP_LABELS[status],
      count: counts[status],
    })),
  ]
  return (
    <nav aria-label="Filtrer par statut" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex w-max gap-2 py-1">
        {tabs.map(({ status, label, count }) => {
          const active = status === current
          return (
            <li key={label}>
              <Link
                href={inboxPath({ status, q })}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 items-center gap-2 border pr-2 pl-4 text-label-s transition-colors lg:h-10 ${
                  active
                    ? 'border-inverse bg-inverse text-text-inverse'
                    : 'border-border-subtle bg-elevated hover:border-border-strong'
                }`}
              >
                {label}{' '}
                <span
                  className={`px-2 py-0.5 leading-5 font-normal ${
                    active ? 'bg-brand text-on-brand' : 'bg-sunken text-text-secondary'
                  }`}
                >
                  {count}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

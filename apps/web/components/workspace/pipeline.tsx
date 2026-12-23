import { QUOTE_STATUSES } from '@etabli/shared/enums'
import type { CountsByStatus } from '@etabli/shared/requests'

import { STATUS_SQUARE } from '../ui/status-badge'
import { STATUS_GROUP_LABELS } from './status-group-labels'

/** How many requests are in each status, and their share of the total (Figma 24:542). */
export function Pipeline({ counts }: Readonly<{ counts: CountsByStatus }>) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  return (
    <dl className="grid gap-x-6 gap-y-5 md:grid-cols-5">
      {QUOTE_STATUSES.map((status) => (
        <div key={status} className="grid grid-cols-[1fr_auto] items-center gap-2">
          <dt className="flex items-center gap-2 text-label-s">
            <span aria-hidden="true" className={`size-2 ${STATUS_SQUARE[status]}`} />
            {STATUS_GROUP_LABELS[status]}
          </dt>
          <dd className="text-[0.8125rem] text-text-secondary">{counts[status]}</dd>
          <dd aria-hidden="true" className="col-span-2 h-1.5 bg-sunken">
            <div
              className="h-full bg-inverse"
              style={{ width: `${String(total === 0 ? 0 : (counts[status] / total) * 100)}%` }}
            />
          </dd>
        </div>
      ))}
    </dl>
  )
}

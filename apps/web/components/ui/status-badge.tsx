import type { QuoteStatus } from '@etabli/shared/enums'
import { STATUS_LABELS } from '@etabli/shared/labels'

/** The colour of each status. Literal class names, so that Tailwind finds them in the source. */
export const STATUS_SQUARE: Record<QuoteStatus, string> = {
  new: 'bg-status-new-fg',
  in_progress: 'bg-status-in-progress-fg',
  quote_sent: 'bg-status-quote-sent-fg',
  won: 'bg-status-won-fg',
  lost: 'bg-status-lost-fg',
}

/** Status of a quote request (Figma 5:100): a 1 px outline and an 8 px square, no pastel fill. */
export function StatusBadge({ status }: Readonly<{ status: QuoteStatus }>) {
  return (
    <span className="inline-flex items-center gap-1.5 border border-border-strong px-2 py-[3px] text-label-s whitespace-nowrap text-text">
      <span aria-hidden="true" className={`size-2 shrink-0 ${STATUS_SQUARE[status]}`} />
      {STATUS_LABELS[status]}
    </span>
  )
}

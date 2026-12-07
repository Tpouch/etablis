import type { QuoteStatus } from './enums'

/**
 * Statuses a request can move to from each status. `won` is final; a `lost` request can be
 * reopened, and a sent quote can go back to `in_progress` when the customer asks for changes.
 */
export const ALLOWED_TRANSITIONS: Readonly<Record<QuoteStatus, readonly QuoteStatus[]>> = {
  new: ['in_progress', 'lost'],
  in_progress: ['quote_sent', 'lost'],
  quote_sent: ['won', 'lost', 'in_progress'],
  won: [],
  lost: ['in_progress'],
}

export function canTransition(from: QuoteStatus, to: QuoteStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to)
}

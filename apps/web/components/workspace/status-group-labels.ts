import type { QuoteStatus } from '@etabli/shared/enums'

/** Names of the groups of requests: `STATUS_LABELS` names the status of a single one. */
export const STATUS_GROUP_LABELS: Record<QuoteStatus, string> = {
  new: 'Nouvelles',
  in_progress: 'En cours',
  quote_sent: 'Devis envoyé',
  won: 'Gagnées',
  lost: 'Perdues',
}

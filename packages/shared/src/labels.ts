import type { Accent, Budget, ContactPreference, QuoteStatus, Timeframe } from './enums'

/** Non-breaking space: keeps "2 000 €" on one line. The one space used in French numbers. */
export const NBSP = '\u00A0'

/** Status badge component (Figma 5:100). */
export const STATUS_LABELS: Record<QuoteStatus, string> = {
  new: 'Nouvelle',
  in_progress: 'En cours',
  quote_sent: 'Devis envoyé',
  won: 'Gagnée',
  lost: 'Perdue',
}

/** Quote form step 4, Budget (Figma 20:1745). */
export const BUDGET_LABELS: Record<Budget, string> = {
  lt_2k: `Moins de 2${NBSP}000${NBSP}€`,
  '2k_5k': `2${NBSP}000 - 5${NBSP}000${NBSP}€`,
  '5k_10k': `5${NBSP}000 - 10${NBSP}000${NBSP}€`,
  gt_10k: `Plus de 10${NBSP}000${NBSP}€`,
  unknown: 'Je ne sais pas encore',
}

/** Quote form step 5, Délai (Figma 44:2469). */
export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  asap: 'Dès que possible',
  within_month: 'Dans le mois',
  within_3_months: 'Dans les 3 mois',
  no_date: 'Pas de date précise',
}

/** Quote form step 6, Coordonnées (Figma 21:1843). `any` has no Figma segment. */
export const CONTACT_PREFERENCE_LABELS: Record<ContactPreference, string> = {
  phone: 'Téléphone',
  email: 'Email',
  any: 'Indifférent',
}

/** Accent picker on Mon site (Figma 26:1071). */
export const ACCENT_LABELS: Record<Accent, string> = {
  cordeau: 'Cordeau',
  sapin: 'Sapin',
  brique: 'Brique',
  ardoise: 'Ardoise',
  chantier: 'Chantier',
}

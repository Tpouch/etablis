import { describe, expect, it } from 'vitest'

import { ACCENTS, BUDGETS, CONTACT_PREFERENCES, QUOTE_STATUSES, TIMEFRAMES } from './enums'
import {
  ACCENT_LABELS,
  BUDGET_LABELS,
  CONTACT_PREFERENCE_LABELS,
  STATUS_LABELS,
  TIMEFRAME_LABELS,
} from './labels'

const NBSP = '\u00A0'

const tables: [string, readonly string[], Record<string, string>][] = [
  ['STATUS_LABELS', QUOTE_STATUSES, STATUS_LABELS],
  ['BUDGET_LABELS', BUDGETS, BUDGET_LABELS],
  ['TIMEFRAME_LABELS', TIMEFRAMES, TIMEFRAME_LABELS],
  ['CONTACT_PREFERENCE_LABELS', CONTACT_PREFERENCES, CONTACT_PREFERENCE_LABELS],
  ['ACCENT_LABELS', ACCENTS, ACCENT_LABELS],
]

describe.each(tables)('%s', (_name, values, labels) => {
  it('has exactly one label per enum value', () => {
    expect(Object.keys(labels)).toEqual([...values])
    for (const label of Object.values(labels)) {
      expect(label.trim()).not.toBe('')
    }
  })

  it('follows the copy rules', () => {
    for (const label of Object.values(labels)) {
      expect(label).not.toMatch(/[\u2013\u2014\u00B7]/)
      expect(label).not.toMatch(/[^\u00A0]€/)
    }
  })
})

describe('French labels', () => {
  it('copies the status badge', () => {
    expect(STATUS_LABELS).toEqual({
      new: 'Nouvelle',
      in_progress: 'En cours',
      quote_sent: 'Devis envoyé',
      won: 'Gagnée',
      lost: 'Perdue',
    })
  })

  it('copies the budget step', () => {
    expect(BUDGET_LABELS).toEqual({
      lt_2k: `Moins de 2${NBSP}000${NBSP}€`,
      '2k_5k': `2${NBSP}000 - 5${NBSP}000${NBSP}€`,
      '5k_10k': `5${NBSP}000 - 10${NBSP}000${NBSP}€`,
      gt_10k: `Plus de 10${NBSP}000${NBSP}€`,
      unknown: 'Je ne sais pas encore',
    })
  })

  it('copies the timeframe step', () => {
    expect(TIMEFRAME_LABELS).toEqual({
      asap: 'Dès que possible',
      within_month: 'Dans le mois',
      within_3_months: 'Dans les 3 mois',
      no_date: 'Pas de date précise',
    })
  })

  it('copies the contact step', () => {
    expect(CONTACT_PREFERENCE_LABELS).toEqual({
      phone: 'Téléphone',
      email: 'Email',
      any: 'Indifférent',
    })
  })

  it('names the accents', () => {
    expect(Object.values(ACCENT_LABELS)).toEqual([
      'Cordeau',
      'Sapin',
      'Brique',
      'Ardoise',
      'Chantier',
    ])
  })
})

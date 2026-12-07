import { describe, expect, it } from 'vitest'
import type { z } from 'zod'

import {
  ACCENTS,
  BUDGETS,
  CONTACT_PREFERENCES,
  PHOTO_ROLES,
  QUOTE_STATUSES,
  SERVICE_AREA_BANDS,
  TIMEFRAMES,
  accentSchema,
  budgetSchema,
  contactPreferenceSchema,
  photoRoleSchema,
  quoteStatusSchema,
  serviceAreaBandSchema,
  timeframeSchema,
} from './enums'

const cases: [string, readonly string[], z.ZodType][] = [
  ['quoteStatusSchema', QUOTE_STATUSES, quoteStatusSchema],
  ['budgetSchema', BUDGETS, budgetSchema],
  ['timeframeSchema', TIMEFRAMES, timeframeSchema],
  ['accentSchema', ACCENTS, accentSchema],
  ['contactPreferenceSchema', CONTACT_PREFERENCES, contactPreferenceSchema],
  ['photoRoleSchema', PHOTO_ROLES, photoRoleSchema],
  ['serviceAreaBandSchema', SERVICE_AREA_BANDS, serviceAreaBandSchema],
]

describe('enum values', () => {
  it('match the data model', () => {
    expect(QUOTE_STATUSES).toEqual(['new', 'in_progress', 'quote_sent', 'won', 'lost'])
    expect(BUDGETS).toEqual(['lt_2k', '2k_5k', '5k_10k', 'gt_10k', 'unknown'])
    expect(TIMEFRAMES).toEqual(['asap', 'within_month', 'within_3_months', 'no_date'])
    expect(ACCENTS).toEqual(['cordeau', 'sapin', 'brique', 'ardoise', 'chantier'])
    expect(CONTACT_PREFERENCES).toEqual(['phone', 'email', 'any'])
    expect(PHOTO_ROLES).toEqual(['before', 'after'])
    expect(SERVICE_AREA_BANDS).toEqual(['lt15', '15to30'])
  })
})

describe.each(cases)('%s', (_name, values, schema) => {
  it('accepts every value', () => {
    for (const value of values) {
      expect(schema.parse(value)).toBe(value)
    }
  })

  it('rejects an unknown value with a French message', () => {
    const result = schema.safeParse('nope')
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toMatch(/^[A-ZÀ-Ý].*[.]$/)
    expect(result.error?.issues[0]?.message).not.toMatch(/Invalid|expected/i)
  })

  it('rejects a missing value with the same French message', () => {
    const missing = schema.safeParse(undefined)
    const unknown = schema.safeParse('nope')
    expect(missing.error?.issues[0]?.message).toBe(unknown.error?.issues[0]?.message)
  })
})

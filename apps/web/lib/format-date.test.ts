import { describe, expect, it } from 'vitest'

import { formatDateTime, formatLongDay, formatShortDate, formatTimeLeft } from './format-date'

// 10:30 in Paris, where the winter offset is one hour.
const now = new Date('2026-12-07T09:30:00.000Z')

describe('formatShortDate', () => {
  it.each([
    ['2026-12-07T09:29:40.000Z', "À l'instant"],
    ['2026-12-07T09:18:00.000Z', 'Il y a 12 min'],
    ['2026-12-07T07:40:00.000Z', '08:40'],
    ['2026-12-06T22:59:00.000Z', 'Hier'],
    ['2026-12-05T23:00:00.000Z', 'Hier'],
    ['2026-11-30T09:00:00.000Z', '30 nov.'],
    ['2025-11-30T09:00:00.000Z', '30 nov. 2025'],
  ])('shows %s as %s', (date, expected) => {
    expect(formatShortDate(date, now)).toBe(expected)
  })

  it('switches day at midnight in Paris, not in UTC', () => {
    // 00:30 and 23:30 in Paris, on either side of midnight.
    const justAfterMidnight = new Date('2026-12-06T23:30:00.000Z')
    expect(formatShortDate('2026-12-06T21:30:00.000Z', justAfterMidnight)).toBe('Hier')
  })

  it('finds yesterday across a change to summer time, a 23 hour day', () => {
    const now = new Date('2026-03-29T22:30:00.000Z')
    expect(formatShortDate('2026-03-28T23:30:00.000Z', now)).toBe('Hier')
  })
})

describe('formatDateTime', () => {
  it.each([
    ['2026-12-07T09:28:00.000Z', "aujourd'hui à 10:28"],
    ['2026-12-06T17:05:00.000Z', 'hier à 18:05'],
    ['2026-11-28T14:30:00.000Z', 'le 28 nov. 2026 à 15:30'],
  ])('shows %s as %s', (date, expected) => {
    expect(formatDateTime(date, now)).toBe(expected)
  })
})

it('writes the day in full', () => {
  expect(formatLongDay(now)).toBe('Lundi 7 décembre 2026')
})

describe('formatTimeLeft', () => {
  const from = new Date('2026-12-07T09:00:00.000Z')

  it.each([
    ['2026-12-10T08:00:00.000Z', '2 j 23 h'],
    // The answer took a moment to come: still the same hour.
    ['2026-12-10T07:59:59.000Z', '2 j 23 h'],
    ['2026-12-07T14:12:00.000Z', '5 h 12 min'],
    ['2026-12-07T09:08:00.000Z', '8 min'],
    ['2026-12-07T08:00:00.000Z', '0 min'],
  ])('until %s: %s', (iso, expected) => {
    expect(formatTimeLeft(iso, from)).toBe(expected)
  })
})

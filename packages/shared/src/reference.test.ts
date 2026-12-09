import { describe, expect, it } from 'vitest'

import { formatReference, referenceYear } from './reference'

describe('formatReference', () => {
  it.each([
    [2026, 142, 'DEV-2026-0142'],
    [2026, 1, 'DEV-2026-0001'],
    [2027, 9999, 'DEV-2027-9999'],
    [2027, 12345, 'DEV-2027-12345'],
  ])('formats (%i, %i) as %s', (year, sequence, reference) => {
    expect(formatReference(year, sequence)).toBe(reference)
  })

  it.each([
    [2026, 0],
    [2026, 1.5],
    [-1, 1],
    [20260, 1],
  ])('rejects (%d, %d)', (year, sequence) => {
    expect(() => formatReference(year, sequence)).toThrow(RangeError)
  })
})

describe('referenceYear', () => {
  it.each([
    ['2026-12-31T22:59:59Z', 2026],
    // Already the new year in Paris.
    ['2026-12-31T23:00:00Z', 2027],
    ['2027-06-15T12:00:00Z', 2027],
  ])('gives the year in Paris at %s', (date, year) => {
    expect(referenceYear(new Date(date))).toBe(year)
  })
})

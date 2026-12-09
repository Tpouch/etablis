import { describe, expect, it } from 'vitest'

import { formatReference, parseReference, referenceYear } from './reference'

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

describe('parseReference', () => {
  it.each([
    ['DEV-2026-0142', { year: 2026, sequence: 142 }],
    ['DEV-2027-12345', { year: 2027, sequence: 12345 }],
  ])('reads %s', (reference, parts) => {
    expect(parseReference(reference)).toEqual(parts)
    expect(formatReference(parts.year, parts.sequence)).toBe(reference)
  })

  it.each([
    'DEV-2026-142',
    'DEV-26-0142',
    'DEV-0999-0001',
    'DEV-2026-0000',
    'DEV-2026-01234',
    'REF-2026-0142',
    'DEV-2026-0142-1',
  ])('rejects %s', (reference) => {
    expect(() => parseReference(reference)).toThrow(RangeError)
  })
})

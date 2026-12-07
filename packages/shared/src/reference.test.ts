import { describe, expect, it } from 'vitest'

import { formatReference } from './reference'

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

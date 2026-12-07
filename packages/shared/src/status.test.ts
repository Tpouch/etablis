import { describe, expect, it } from 'vitest'

import { QUOTE_STATUSES } from './enums'
import { ALLOWED_TRANSITIONS, canTransition } from './status'

describe('ALLOWED_TRANSITIONS', () => {
  it('follows the request lifecycle', () => {
    expect(ALLOWED_TRANSITIONS).toEqual({
      new: ['in_progress', 'lost'],
      in_progress: ['quote_sent', 'lost'],
      quote_sent: ['won', 'lost', 'in_progress'],
      won: [],
      lost: ['in_progress'],
    })
  })
})

describe('canTransition', () => {
  it.each([
    ['quote_sent', 'won'],
    ['new', 'in_progress'],
    ['lost', 'in_progress'],
  ] as const)('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true)
  })

  it.each([
    ['won', 'lost'],
    ['new', 'won'],
    ['new', 'quote_sent'],
  ] as const)('refuses %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false)
  })

  it('refuses staying on the same status', () => {
    for (const status of QUOTE_STATUSES) {
      expect(canTransition(status, status)).toBe(false)
    }
  })
})

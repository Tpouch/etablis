import { DEMO_KEY_PATTERN } from '@etabli/shared/demo'
import { describe, expect, it } from 'vitest'
import { generateDemoKey } from './keys'

describe('generateDemoKey', () => {
  it('draws 6 characters of the base32 alphabet', () => {
    const keys = Array.from({ length: 1000 }, () => generateDemoKey())

    for (const key of keys) expect(key).toMatch(DEMO_KEY_PATTERN)
    // 6000 draws: every one of the 32 characters shows up, unless the draw is biased.
    expect(new Set(keys.join('')).size).toBe(32)
  })
})

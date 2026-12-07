import { describe, expect, it } from 'vitest'

import { SHARED_VERSION } from './version'

describe('SHARED_VERSION', () => {
  it('matches the package version', () => {
    expect(SHARED_VERSION).toBe('0.1.0')
  })
})

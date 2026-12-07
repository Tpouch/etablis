import { SHARED_VERSION } from '@etabli/shared/version'
import { describe, expect, it } from 'vitest'

describe('workspace packages', () => {
  it('resolves @etabli/shared subpath exports', () => {
    expect(SHARED_VERSION).toBe('0.1.0')
  })
})

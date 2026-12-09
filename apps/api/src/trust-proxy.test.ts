import { describe, expect, it } from 'vitest'
import { compileTrustProxy } from './trust-proxy'

describe('compileTrustProxy', () => {
  it('trusts every entry of the list, and nothing else', () => {
    const trusted = compileTrustProxy('loopback, 172.16.0.0/12')

    expect(trusted('127.0.0.1', 0)).toBe(true)
    expect(trusted('::1', 0)).toBe(true)
    expect(trusted('172.20.0.5', 0)).toBe(true)
    expect(trusted('203.0.113.9', 0)).toBe(false)
  })
})

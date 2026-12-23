// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy, securityHeaders } from './security-headers'

/** The sources of one directive, or `undefined` when the policy does not have it. */
function directive(policy: string, name: string): string[] | undefined {
  const found = policy.split('; ').find((part) => part.startsWith(`${name} `))
  return found?.split(' ').slice(1)
}

describe('contentSecurityPolicy', () => {
  it.each([
    ['default-src', ["'self'"]],
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['frame-src', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
    ['form-action', ["'self'"]],
    ['base-uri', ["'self'"]],
    ['object-src', ["'none'"]],
  ])('limits %s, with or without a nonce', (name, sources) => {
    expect(directive(contentSecurityPolicy({ isProd: true }), name)).toEqual(sources)
    expect(directive(contentSecurityPolicy({ isProd: true, nonce: 'abc' }), name)).toEqual(sources)
  })

  it('lets a prerendered page run its inline scripts, and no script of another origin', () => {
    const policy = contentSecurityPolicy({ isProd: true })

    expect(directive(policy, 'script-src')).toEqual(["'self'", "'unsafe-inline'"])
  })

  it('only trusts the scripts that carry the nonce, and those they load', () => {
    const policy = contentSecurityPolicy({ isProd: true, nonce: 'abc' })

    expect(directive(policy, 'script-src')).toEqual(["'nonce-abc'", "'strict-dynamic'"])
  })

  it('allows eval in development only, for the error stacks of React', () => {
    expect(contentSecurityPolicy({ isProd: true })).not.toContain('unsafe-eval')
    expect(contentSecurityPolicy({ isProd: true, nonce: 'abc' })).not.toContain('unsafe-eval')
    expect(contentSecurityPolicy({ isProd: false })).toContain("'unsafe-eval'")
    expect(contentSecurityPolicy({ isProd: false, nonce: 'abc' })).toContain("'unsafe-eval'")
  })
})

describe('securityHeaders', () => {
  it('sends the policy without a nonce, and the other headers', () => {
    expect(securityHeaders({ isProd: true })).toEqual([
      { key: 'Content-Security-Policy', value: contentSecurityPolicy({ isProd: true }) },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ])
  })
})

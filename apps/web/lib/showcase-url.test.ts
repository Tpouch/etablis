// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { showcaseUrl } from './showcase-url'

describe('showcaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    [
      'https://etabli.devgoblin.fr',
      'etabli.devgoblin.fr',
      'https://morel-paysage.etabli.devgoblin.fr',
    ],
    ['http://localhost:3015', 'localhost', 'http://morel-paysage.localhost:3015'],
    ['http://localhost:3015', undefined, 'http://morel-paysage.localhost:3015'],
  ])('on %s with the root domain %s, is %s', (origin, rootDomain, expected) => {
    vi.stubEnv('PUBLIC_ORIGIN', origin)
    vi.stubEnv('ROOT_DOMAIN', rootDomain)

    expect(showcaseUrl('morel-paysage')).toBe(expected)
  })
})

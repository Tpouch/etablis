import { describe, expect, it } from 'vitest'

import { parseShowcaseHost, showcaseUrl } from './host'
import { RESERVED_SLUGS } from './slug'

const PROD = 'etabli.devgoblin.fr'

describe('parseShowcaseHost', () => {
  it.each([
    ['menuiserie-lambert.localhost:3000', 'localhost', 'menuiserie-lambert'],
    ['Menuiserie-Lambert--ab2c7d.Etabli.Devgoblin.fr.', PROD, 'menuiserie-lambert--ab2c7d'],
    ['morel-paysage.etabli.devgoblin.fr:443', PROD, 'morel-paysage'],
    ['morel-paysage--ab2c7d.localhost', 'localhost', 'morel-paysage--ab2c7d'],
    ['morel--zzzzzz.localhost', 'localhost', 'morel--zzzzzz'],
    ['ab.localhost', 'localhost', 'ab'],
    ['lambert.ETABLI.devgoblin.fr', 'Etabli.Devgoblin.FR', 'lambert'],
  ])('reads %s under %s as the showcase %s', (host, root, slug) => {
    expect(parseShowcaseHost(host, root)).toEqual({ kind: 'showcase', slug })
  })

  it.each([
    [PROD, PROD],
    ['www.etabli.devgoblin.fr', PROD],
    ['ETABLI.devgoblin.fr.:443', PROD],
    ['localhost:3000', 'localhost'],
    ['www.localhost:3000', 'localhost'],
  ])('reads %s under %s as the root', (host, root) => {
    expect(parseShowcaseHost(host, root)).toEqual({ kind: 'root' })
  })

  it.each([
    ['a.b.etabli.devgoblin.fr', PROD],
    ['evil.com', PROD],
    ['notetabli.devgoblin.fr', PROD],
    ['-x.localhost', 'localhost'],
    ['x-.localhost', 'localhost'],
    ['under_score.localhost', 'localhost'],
    ['a.localhost', 'localhost'],
    [`${'a'.repeat(41)}.localhost`, 'localhost'],
    ['menuiserie--lambert.localhost', 'localhost'],
    ['menuiserie-lambert--ab2c7.localhost', 'localhost'],
    ['menuiserie-lambert--ab2c7d--ab2c7d.localhost', 'localhost'],
    ['--ab2c7d.localhost', 'localhost'],
    ['api--ab2c7d.localhost', 'localhost'],
    ['.localhost', 'localhost'],
    ['', 'localhost'],
  ])('reads %s under %s as invalid', (host, root) => {
    expect(parseShowcaseHost(host, root)).toEqual({ kind: 'invalid' })
  })

  it.each(['', '  ', '.', ':3000'])('throws on the empty root domain %j', (root) => {
    expect(() => parseShowcaseHost('lambert.localhost', root)).toThrow(
      'parseShowcaseHost needs a root domain',
    )
  })

  it.each(RESERVED_SLUGS.filter((slug) => slug !== 'www'))(
    'reads the reserved subdomain %s as invalid',
    (slug) => {
      expect(parseShowcaseHost(`${slug}.${PROD}`, PROD)).toEqual({ kind: 'invalid' })
    },
  )

  it('accepts the longest slug, and its demo copy', () => {
    const slug = 'a'.repeat(40)
    expect(parseShowcaseHost(`${slug}.localhost`, 'localhost')).toEqual({ kind: 'showcase', slug })
    expect(parseShowcaseHost(`${slug}--ab2c7d.localhost`, 'localhost')).toEqual({
      kind: 'showcase',
      slug: `${slug}--ab2c7d`,
    })
  })
})

describe('showcaseUrl', () => {
  it.each([
    ['https://etabli.devgoblin.fr', PROD, 'https://morel-paysage--ab2c7d.etabli.devgoblin.fr'],
    ['http://localhost:3015', 'localhost', 'http://morel-paysage--ab2c7d.localhost:3015'],
  ])('puts the slug in front of the root domain, on the origin %s', (origin, root, expected) => {
    expect(showcaseUrl('morel-paysage--ab2c7d', origin, root)).toBe(expected)
  })
})

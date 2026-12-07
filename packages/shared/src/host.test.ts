import { describe, expect, it } from 'vitest'

import { parseShowcaseHost } from './host'

const PROD = 'etabli.devgoblin.fr'

describe('parseShowcaseHost', () => {
  it.each([
    ['menuiserie-lambert.localhost:3000', 'localhost', 'menuiserie-lambert'],
    ['Menuiserie-Lambert--ab2c7d.Etabli.Devgoblin.fr.', PROD, 'menuiserie-lambert--ab2c7d'],
    ['morel-paysage.etabli.devgoblin.fr:443', PROD, 'morel-paysage'],
    ['a.localhost', 'localhost', 'a'],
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
    [`${'a'.repeat(64)}.localhost`, 'localhost'],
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

  it('accepts a 63-character slug', () => {
    const slug = 'a'.repeat(63)
    expect(parseShowcaseHost(`${slug}.localhost`, 'localhost')).toEqual({ kind: 'showcase', slug })
  })
})

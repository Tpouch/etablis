import { describe, expect, it } from 'vitest'

import { RESERVED_SLUGS, demoSlug, parseDemoSlug, slugSchema } from './slug'

describe('slugSchema', () => {
  it.each(['menuiserie-lambert', 'morel-paysage', 'ab', 'atelier-2', '3d-bois', 'a'.repeat(40)])(
    'accepts %j',
    (slug) => {
      expect(slugSchema.parse(slug)).toBe(slug)
    },
  )

  it.each([
    ['a', 'Saisissez au moins 2 caractères.'],
    ['a'.repeat(41), 'Saisissez au plus 40 caractères.'],
    ['menuiserie--lambert', 'Les doubles tirets sont réservés aux sites de démonstration.'],
    ['-lambert', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
    ['lambert-', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
    ['Lambert', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
    ['menuiserie_lambert', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
    ['menuiserie lambert', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
    ['ébéniste', 'Utilisez des minuscules, des chiffres et des tirets simples.'],
  ])('rejects %j in French', (slug, message) => {
    expect(slugSchema.safeParse(slug).error?.issues[0]?.message).toBe(message)
  })

  it.each(RESERVED_SLUGS)('rejects the reserved slug %j', (slug) => {
    expect(slugSchema.safeParse(slug).error?.issues[0]?.message).toBe(
      'Cette adresse est réservée, choisissez-en une autre.',
    )
  })

  it('reserves the subdomains of the product and its services', () => {
    expect(RESERVED_SLUGS).toEqual([
      'www',
      'api',
      'app',
      'admin',
      'mail',
      'status',
      'docs',
      'static',
      'assets',
      'demo',
    ])
  })
})

describe('demoSlug', () => {
  it('joins the template slug and the instance key with a double hyphen', () => {
    expect(demoSlug('menuiserie-lambert', 'ab2c7d')).toBe('menuiserie-lambert--ab2c7d')
  })

  it.each([
    ['menuiserie--lambert', 'ab2c7d'],
    ['www', 'ab2c7d'],
    ['menuiserie-lambert', 'AB2C7D'],
    ['menuiserie-lambert', 'ab2c7'],
  ])('refuses the template %j with the key %j', (templateSlug, key) => {
    expect(() => demoSlug(templateSlug, key)).toThrow()
  })
})

describe('parseDemoSlug', () => {
  it.each([
    ['menuiserie-lambert--ab2c7d', 'menuiserie-lambert', 'ab2c7d'],
    ['morel--zzzzzz', 'morel', 'zzzzzz'],
    [`${'a'.repeat(40)}--234567`, 'a'.repeat(40), '234567'],
  ])('splits %j', (slug, templateSlug, key) => {
    expect(parseDemoSlug(slug)).toEqual({ templateSlug, key })
  })

  it('reads back what demoSlug builds', () => {
    expect(parseDemoSlug(demoSlug('morel-paysage', 'ab2c7d'))).toEqual({
      templateSlug: 'morel-paysage',
      key: 'ab2c7d',
    })
  })

  it.each([
    'menuiserie-lambert',
    'menuiserie-lambert-ab2c7d',
    'menuiserie-lambert--',
    '--ab2c7d',
    'menuiserie-lambert--ab2c7',
    'menuiserie-lambert--ab2c7d8',
    'menuiserie-lambert--AB2C7D',
    'menuiserie--lambert--ab2c7d',
    'menuiserie-lambert---ab2c7d',
    'api--ab2c7d',
    'a--ab2c7d',
  ])('returns null for %j', (slug) => {
    expect(parseDemoSlug(slug)).toBeNull()
  })
})

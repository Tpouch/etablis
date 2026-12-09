import { describe, expect, it } from 'vitest'

import { revalidateBodySchema, siteTag } from './revalidate'

describe('siteTag', () => {
  it('names the cache tag of a site', () => {
    expect(siteTag('morel-paysage')).toBe('site:morel-paysage')
  })
})

describe('revalidateBodySchema', () => {
  it('accepts a list of tags', () => {
    const body = { tags: [siteTag('a'), siteTag('b')] }

    expect(revalidateBodySchema.parse(body)).toEqual(body)
  })

  it.each([
    ['no tags', {}],
    ['an empty list', { tags: [] }],
    ['an empty tag', { tags: [''] }],
    ['a tag that is not a string', { tags: [1] }],
    ['a tag over 256 characters', { tags: ['a'.repeat(257)] }],
    ['over 100 tags', { tags: Array.from({ length: 101 }, (_, index) => siteTag(String(index))) }],
  ])('refuses %s', (_label, body) => {
    expect(revalidateBodySchema.safeParse(body).success).toBe(false)
  })
})

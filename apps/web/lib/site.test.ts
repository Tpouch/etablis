import { siteViewFixture } from '@etabli/shared/fixtures'
import { siteViewSchema } from '@etabli/shared/site'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiGet } from './api'
import { getSite, siteTag } from './site'

vi.mock('./api', () => ({ apiGet: vi.fn() }))

describe('getSite', () => {
  afterEach(() => {
    vi.mocked(apiGet).mockReset()
  })

  it('reads the public site view, cached under the site tag', async () => {
    vi.mocked(apiGet).mockResolvedValue(siteViewFixture)

    await expect(getSite('menuiserie-lambert')).resolves.toBe(siteViewFixture)
    expect(apiGet).toHaveBeenCalledWith('/api/public/sites/menuiserie-lambert', siteViewSchema, {
      next: { tags: ['site:menuiserie-lambert'], revalidate: 3600 },
    })
  })

  it('passes a 404 through as null', async () => {
    vi.mocked(apiGet).mockResolvedValue(null)

    await expect(getSite('nope')).resolves.toBeNull()
  })

  it('encodes the slug in the path', async () => {
    vi.mocked(apiGet).mockResolvedValue(null)

    await getSite('a/../b')

    expect(vi.mocked(apiGet).mock.calls[0]?.[0]).toBe('/api/public/sites/a%2F..%2Fb')
  })

  it('names the tag the API revalidates', () => {
    expect(siteTag('morel-paysage')).toBe('site:morel-paysage')
  })
})

import { describe, expect, it } from 'vitest'

import { PUBLIC_FILES_PATH, publicFileUrl, publicFileUrlSchema } from './files'

const ORG = '2f0c6a1e-6b55-5d4c-9a43-8d1f7f0e3b21'

describe('publicFileUrl', () => {
  it('serves a public file under its organization', () => {
    expect(publicFileUrl(ORG, 'projects/p1/0.webp')).toBe(
      `/api/files/public/${ORG}/public/projects/p1/0.webp`,
    )
    expect(publicFileUrl(ORG, 'hero.webp').startsWith(PUBLIC_FILES_PATH)).toBe(true)
  })
})

describe('publicFileUrlSchema', () => {
  it('accepts what publicFileUrl gives', () => {
    const url = publicFileUrl(ORG, 'services/s1/photo-0123456789ab.webp')

    expect(publicFileUrlSchema.parse(url)).toBe(url)
  })

  it.each([
    `/api/files/public/orgs/${ORG}/public/hero.webp`,
    `/api/files/public/${ORG}/private/requests/r1/1.webp`,
    `/api/files/public/${ORG}/public/`,
    `https://cdn.example/api/files/public/${ORG}/public/hero.webp`,
    `/api/files/public/${ORG}/public/hero.webp?v=2`,
    `/api/files/public/${ORG}/public/../private/requests/r1/1.webp`,
    `/api/files/public/${ORG}/public/./hero.webp`,
    `/api/files/public/${ORG}/public//hero.webp`,
    '/api/app/requests/r1/photos/p1',
  ])('refuses %s', (url) => {
    expect(publicFileUrlSchema.safeParse(url).success).toBe(false)
  })
})

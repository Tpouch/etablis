import { describe, expect, it } from 'vitest'

import { PUBLIC_FILES_PATH, publicFileUrl } from './files'

const ORG = '2f0c6a1e-6b55-5d4c-9a43-8d1f7f0e3b21'

describe('publicFileUrl', () => {
  it('serves a public file under its organization', () => {
    expect(publicFileUrl(ORG, 'projects/p1/0.webp')).toBe(
      `/api/files/public/${ORG}/public/projects/p1/0.webp`,
    )
    expect(publicFileUrl(ORG, 'hero.webp').startsWith(PUBLIC_FILES_PATH)).toBe(true)
  })
})

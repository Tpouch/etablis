import { PUBLIC_FILES_PATH } from '@etabli/shared/files'
import { describe, expect, it } from 'vitest'
import { InvalidStorageKeyError } from '../adapters/local-disk-storage'
import { hashedName, orgPrefix, privateKey, publicKey, publicUrl } from './keys'

const ORG = '2f0c6a1e-6b55-5d4c-9a43-8d1f7f0e3b21'

describe('storage keys', () => {
  it('scopes every key under its organization', () => {
    expect(orgPrefix(ORG)).toBe(`orgs/${ORG}/`)
    expect(publicKey(ORG, 'projects', 'p1', '0.webp')).toBe(`orgs/${ORG}/public/projects/p1/0.webp`)
    expect(privateKey(ORG, 'requests', 'r1', '1.webp')).toBe(
      `orgs/${ORG}/private/requests/r1/1.webp`,
    )
  })

  it('refuses parts that would leave the organization folder', () => {
    expect(() => publicKey(ORG, '..', 'private', 'x.webp')).toThrow(InvalidStorageKeyError)
    expect(() => publicKey(ORG, 'a/../../b.webp')).toThrow(InvalidStorageKeyError)
    expect(() => privateKey('../other', 'x.webp')).toThrow(InvalidStorageKeyError)
    expect(() => publicKey(ORG)).toThrow(InvalidStorageKeyError)
  })

  it('maps a public key to its URL and back', () => {
    const key = publicKey(ORG, 'hero.webp')
    const url = publicUrl(key)

    expect(url).toBe(`/api/files/public/${ORG}/public/hero.webp`)
    expect(`orgs/${url.slice(PUBLIC_FILES_PATH.length)}`).toBe(key)
  })

  it('never gives a URL to a private key', () => {
    expect(() => publicUrl(privateKey(ORG, 'requests', 'r1', '1.webp'))).toThrow(
      InvalidStorageKeyError,
    )
  })

  it('names a file after its content, so a new version gets a new URL', () => {
    const name = hashedName('hero', Buffer.from('first'))

    expect(name).toMatch(/^hero-[0-9a-f]{12}\.webp$/)
    expect(hashedName('hero', Buffer.from('first'))).toBe(name)
    expect(hashedName('hero', Buffer.from('second'))).not.toBe(name)
  })
})

import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { InvalidStorageKeyError, LocalDiskStorage } from './local-disk-storage'

describe('LocalDiskStorage', () => {
  let root: string
  let storage: LocalDiskStorage

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'etabli-storage-'))
    storage = new LocalDiskStorage(root)
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('round-trips bytes and mime type', async () => {
    await storage.put('orgs/a/public/projects/p1/1.webp', Buffer.from('image'), 'image/webp')

    const file = await storage.get('orgs/a/public/projects/p1/1.webp')

    expect(file?.bytes.toString()).toBe('image')
    expect(file?.mime).toBe('image/webp')
  })

  it('returns null for a missing key', async () => {
    expect(await storage.get('orgs/a/public/missing.webp')).toBeNull()
  })

  it('deletes one key, and ignores a missing one', async () => {
    await storage.put('orgs/a/public/logo.png', Buffer.from('logo'), 'image/png')

    await storage.delete('orgs/a/public/logo.png')
    await storage.delete('orgs/a/public/logo.png')

    expect(await storage.get('orgs/a/public/logo.png')).toBeNull()
  })

  it('deletes everything under a prefix and nothing else', async () => {
    await storage.put('orgs/a/public/1.webp', Buffer.from('1'), 'image/webp')
    await storage.put('orgs/a/private/requests/r1/1.webp', Buffer.from('2'), 'image/webp')
    await storage.put('orgs/b/public/1.webp', Buffer.from('3'), 'image/webp')

    await storage.deletePrefix('orgs/a/')

    expect(await storage.get('orgs/a/public/1.webp')).toBeNull()
    expect(await storage.get('orgs/a/private/requests/r1/1.webp')).toBeNull()
    expect((await storage.get('orgs/b/public/1.webp'))?.bytes.toString()).toBe('3')
  })

  it('copies every key under a prefix to another prefix', async () => {
    await storage.put('orgs/template/public/projects/p1/1.webp', Buffer.from('1'), 'image/webp')
    await storage.put('orgs/template/private/requests/r1/1.webp', Buffer.from('2'), 'image/jpeg')

    await storage.copyPrefix('orgs/template/', 'orgs/copy/')

    expect(await storage.get('orgs/copy/public/projects/p1/1.webp')).toEqual({
      bytes: Buffer.from('1'),
      mime: 'image/webp',
    })
    expect((await storage.get('orgs/copy/private/requests/r1/1.webp'))?.mime).toBe('image/jpeg')
    expect((await storage.get('orgs/template/public/projects/p1/1.webp'))?.mime).toBe('image/webp')
  })

  it('treats copying or deleting an empty prefix as a no-op', async () => {
    await storage.copyPrefix('orgs/none/', 'orgs/copy/')
    await storage.deletePrefix('orgs/none/')

    expect(await readdir(root)).toEqual([])
  })

  it.each([
    'orgs/a/../b/x',
    'orgs/a/public/../../b/public/x',
    'etc/passwd',
    '/orgs/a/public/x',
    'orgs/a/shared/x',
    'orgs/a/public/',
    'orgs/a/public/.',
    'orgs/a/public/./x',
    'orgs/a/public/...',
    'orgs/a/public/a b.webp',
    'orgs/a/public/x.webp.mime',
  ])('rejects the key %s', async (key) => {
    await expect(storage.put(key, Buffer.from('x'), 'text/plain')).rejects.toThrow(
      InvalidStorageKeyError,
    )
    await expect(storage.get(key)).rejects.toThrow(InvalidStorageKeyError)
    await expect(storage.delete(key)).rejects.toThrow(InvalidStorageKeyError)
  })

  it.each(['orgs/', '', 'orgs/a', 'orgs/../', 'orgs/a/../b/', 'orgs/a/public/./'])(
    'rejects the prefix %j',
    async (prefix) => {
      await expect(storage.deletePrefix(prefix)).rejects.toThrow(InvalidStorageKeyError)
      await expect(storage.copyPrefix(prefix, 'orgs/b/')).rejects.toThrow(InvalidStorageKeyError)
      await expect(storage.copyPrefix('orgs/b/', prefix)).rejects.toThrow(InvalidStorageKeyError)
    },
  )
})

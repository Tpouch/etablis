import { describe, expect, it, vi } from 'vitest'
import { InMemoryStorage } from '../../test/fakes'
import type { ProcessedImage } from './images'
import { publicKey } from './keys'
import { storeImage } from './store-image'

const key = publicKey('org-1', 'site', 'logo.webp')
const image: ProcessedImage = {
  bytes: Buffer.from('x'),
  mime: 'image/webp',
  width: 1,
  height: 1,
}

describe('storeImage', () => {
  it('stores the file before the write, and returns what it returns', async () => {
    const storage = new InMemoryStorage()

    const stored = await storeImage(
      storage,
      key,
      image,
      () => Promise.resolve([...storage.files.keys()]),
      { warn: vi.fn() },
    )

    expect(stored).toEqual([key])
  })

  it('deletes the file when the write fails', async () => {
    const storage = new InMemoryStorage()
    const failure = new Error('write failed')

    await expect(
      storeImage(storage, key, image, () => Promise.reject(failure), { warn: vi.fn() }),
    ).rejects.toBe(failure)

    expect(storage.files.size).toBe(0)
  })

  it('throws the error of the write, and logs the one of the cleanup', async () => {
    const storage = new InMemoryStorage()
    const failure = new Error('write failed')
    const cleanupFailure = new Error('disk error')
    storage.delete = () => Promise.reject(cleanupFailure)
    const log = { warn: vi.fn() }

    await expect(storeImage(storage, key, image, () => Promise.reject(failure), log)).rejects.toBe(
      failure,
    )

    expect(log.warn).toHaveBeenCalledWith({ err: cleanupFailure, key }, expect.any(String))
  })
})

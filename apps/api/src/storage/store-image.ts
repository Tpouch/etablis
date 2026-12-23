import type { FastifyBaseLogger } from 'fastify'
import type { AppDeps } from '../deps'
import type { ProcessedImage } from './images'

/**
 * Stores an image under a new key, then runs `write`, which saves the key in a row: a row never
 * points at a missing file. When either fails, the file is deleted and the error thrown again, so
 * `key` must be of no other file. A cleanup that fails is only logged.
 */
export async function storeImage<T>(
  storage: AppDeps['storage'],
  key: string,
  image: ProcessedImage,
  write: () => Promise<T>,
  log: Pick<FastifyBaseLogger, 'warn'>,
): Promise<T> {
  try {
    await storage.put(key, image.bytes, image.mime)
    return await write()
  } catch (error) {
    try {
      await storage.delete(key)
    } catch (cleanupError) {
      log.warn({ err: cleanupError, key }, 'Unsaved image not deleted')
    }
    throw error
  }
}

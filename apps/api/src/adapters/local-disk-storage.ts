import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import type { Storage } from '../deps'

// A path segment, never `.`, `..` or any other run of dots alone.
const SEGMENT = String.raw`(?!\.+(?:/|$))[A-Za-z0-9_.-]+`
const KEY = new RegExp(`^orgs/[A-Za-z0-9-]+/(public|private)/${SEGMENT}(/${SEGMENT})*$`)
const PREFIX = new RegExp(`^orgs/[A-Za-z0-9-]+/((public|private)/(${SEGMENT}/)*)?$`)
// The mime type of `<key>` is stored next to it, in `<key>.mime`.
const MIME_SUFFIX = '.mime'

export class InvalidStorageKeyError extends Error {
  constructor(key: string) {
    super(`Invalid storage key: ${JSON.stringify(key)}`)
    this.name = 'InvalidStorageKeyError'
  }
}

/** Stores files under `rootDir`, one file per key. */
export class LocalDiskStorage implements Storage {
  private readonly root: string

  constructor(rootDir: string) {
    this.root = resolve(rootDir)
  }

  async put(key: string, bytes: Buffer, mime: string): Promise<void> {
    const path = this.keyPath(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, bytes)
    await writeFile(path + MIME_SUFFIX, mime)
  }

  async get(key: string): Promise<{ bytes: Buffer; mime: string } | null> {
    const path = this.keyPath(key)
    try {
      const [bytes, mime] = await Promise.all([
        readFile(path),
        readFile(path + MIME_SUFFIX, 'utf8'),
      ])
      return { bytes, mime }
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async delete(key: string): Promise<void> {
    const path = this.keyPath(key)
    await Promise.all([rm(path, { force: true }), rm(path + MIME_SUFFIX, { force: true })])
  }

  async deletePrefix(prefix: string): Promise<void> {
    await rm(this.prefixPath(prefix), { recursive: true, force: true })
  }

  async copyPrefix(from: string, to: string): Promise<void> {
    const source = this.prefixPath(from)
    const target = this.prefixPath(to)
    try {
      await cp(source, target, { recursive: true })
    } catch (error) {
      if (!isNotFound(error)) throw error
    }
  }

  private keyPath(key: string): string {
    assertStorageKey(key)
    return this.inRoot(key)
  }

  private prefixPath(prefix: string): string {
    assertStoragePrefix(prefix)
    return this.inRoot(prefix)
  }

  // Defence in depth: the patterns above already rule out leaving the root.
  private inRoot(relative: string): string {
    const path = join(this.root, relative)
    if (!path.startsWith(this.root + sep)) throw new InvalidStorageKeyError(relative)
    return path
  }
}

/** Throws unless `key` names one file under an organization's public or private area. */
export function assertStorageKey(key: string): void {
  if (!KEY.test(key) || key.includes('..') || key.endsWith(MIME_SUFFIX)) {
    throw new InvalidStorageKeyError(key)
  }
}

/** Throws unless `prefix` is a folder of one organization, such as `orgs/<id>/`. */
export function assertStoragePrefix(prefix: string): void {
  if (!PREFIX.test(prefix) || prefix.includes('..')) throw new InvalidStorageKeyError(prefix)
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

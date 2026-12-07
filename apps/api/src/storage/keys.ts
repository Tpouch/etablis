import { createHash } from 'node:crypto'
import { assertStorageKey, InvalidStorageKeyError } from '../adapters/local-disk-storage'

/** Where the files module serves public keys; the URL path is the key without `orgs/`. */
export const PUBLIC_FILES_PATH = '/api/files/public/'

/** The folder holding every file of one organization, `orgs/<orgId>/`. */
export function orgPrefix(orgId: string): string {
  return `orgs/${orgId}/`
}

/** A file anyone may read through the files module: site, service and project photos, logo. */
export function publicKey(orgId: string, ...parts: string[]): string {
  return keyOf(orgId, 'public', parts)
}

/** A file only the organization's workspace reads, such as a quote request photo. */
export function privateKey(orgId: string, ...parts: string[]): string {
  return keyOf(orgId, 'private', parts)
}

/** The URL of a public key: `/api/files/public/<orgId>/public/...`. Throws for any other key. */
export function publicUrl(key: string): string {
  assertStorageKey(key)
  // `orgs/<orgId>/<area>/...`, as checked just above.
  if (key.split('/')[2] !== 'public') throw new InvalidStorageKeyError(key)
  return PUBLIC_FILES_PATH + key.slice('orgs/'.length)
}

/**
 * `<stem>-<hash>.webp`, named after the bytes: public files are served as immutable, so a file
 * that changes must change its key, or browsers keep the old version for a year.
 */
export function hashedName(stem: string, bytes: Uint8Array): string {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  return `${stem}-${hash}.webp`
}

function keyOf(orgId: string, area: 'public' | 'private', parts: string[]): string {
  const key = `${orgPrefix(orgId)}${area}/${parts.join('/')}`
  assertStorageKey(key)
  return key
}

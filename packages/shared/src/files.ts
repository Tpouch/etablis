import { z } from 'zod'

/** Where the API serves the public files of the showcase sites, without a session. */
export const PUBLIC_FILES_PATH = '/api/files/public/'

/**
 * The URL of a public file of an organization, `/api/files/public/<orgId>/public/<path>`: its
 * storage key `orgs/<orgId>/public/<path>` without `orgs/`.
 */
export function publicFileUrl(orgId: string, path: string): string {
  return `${PUBLIC_FILES_PATH}${orgId}/public/${path}`
}

// A path segment, as in a storage key: never `.`, `..` or any other run of dots alone.
const SEGMENT = String.raw`(?!\.+(?:/|$))[\w.-]+`

/** A URL `publicFileUrl` builds: a path on the web origin, with no query. */
export const publicFileUrlSchema = z
  .string()
  .regex(new RegExp(`^${PUBLIC_FILES_PATH}[A-Za-z0-9-]+/public(?:/${SEGMENT})+$`))

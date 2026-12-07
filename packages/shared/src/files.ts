/** Where the API serves the public files of the showcase sites, without a session. */
export const PUBLIC_FILES_PATH = '/api/files/public/'

/**
 * The URL of a public file of an organization, `/api/files/public/<orgId>/public/<path>`: its
 * storage key `orgs/<orgId>/public/<path>` without `orgs/`.
 */
export function publicFileUrl(orgId: string, path: string): string {
  return `${PUBLIC_FILES_PATH}${orgId}/public/${path}`
}

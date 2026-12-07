const DEV_API_INTERNAL_URL = 'http://localhost:4000'

/**
 * Where the web server reaches the API, without a trailing slash. Used by the `/api/*` rewrite in
 * `next.config.ts` and by the API client on the server.
 *
 * `required` is true for a production build, where the rewrite target is frozen into the output,
 * and by default in production: falling back to localhost there would fail in silence.
 */
export function apiInternalUrl(required = process.env.NODE_ENV === 'production'): string {
  const url = (process.env.API_INTERNAL_URL ?? '').trim()
  if (url !== '') return url.endsWith('/') ? url.slice(0, -1) : url
  if (required) {
    throw new Error(
      'API_INTERNAL_URL must be set in production, for `next build` and for `next typegen` (run by ' +
        'pnpm typecheck): the /api rewrite target is frozen into the build. In development, run ' +
        '`pnpm env:init`.',
    )
  }
  return DEV_API_INTERNAL_URL
}

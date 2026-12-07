const DEV_PUBLIC_ORIGIN = 'http://localhost:3000'

/**
 * The web origin, as the API knows it. The API refuses a state-changing request whose `Origin` is
 * not this one, so the web server only relays a visitor's write when the visitor is on it.
 *
 * `required` is true by default in production: falling back to localhost there would get every
 * server-side write refused.
 */
export function publicOrigin(required = process.env.NODE_ENV === 'production'): string {
  const origin = (process.env.PUBLIC_ORIGIN ?? '').trim()
  if (origin !== '') return new URL(origin).origin
  if (required) {
    throw new Error(
      'PUBLIC_ORIGIN must be set in production: server-side writes are refused without it. ' +
        'In development, run `pnpm env:init`.',
    )
  }
  return DEV_PUBLIC_ORIGIN
}

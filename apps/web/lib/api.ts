import { type ApiIssue, apiErrorSchema } from '@etabli/shared/errors'
import type { ZodType } from 'zod'

import { apiInternalUrl } from './api-internal-url'
import { publicOrigin } from './public-origin'

/**
 * `fetch` options, Next.js cache options (`next.tags`, `next.revalidate`) included. The method and
 * the body come from `apiGet` and `apiSend`.
 */
export type ApiInit = Omit<RequestInit, 'method' | 'body'>

export type ApiMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * A non-2xx answer other than 404. `body` is the parsed JSON, or the text if it is not JSON;
 * `issues` lists the rejected fields of an `invalid_request`, and is empty otherwise.
 */
export class ApiError extends Error {
  readonly issues: readonly ApiIssue[]

  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API request failed with status ${String(status)}`)
    this.name = 'ApiError'
    this.issues = apiErrorSchema.safeParse(body).data?.issues ?? []
  }
}

/**
 * Thrown on the server, before any request, for a write whose visitor is not on the web origin:
 * the API would refuse it with this same 403 from a browser.
 */
export class ForbiddenOriginError extends ApiError {
  constructor() {
    super(403, { error: 'bad_origin' })
    this.name = 'ForbiddenOriginError'
  }
}

/**
 * The URL to fetch for an API path. On the server, the API is reached directly; in the browser,
 * paths stay relative, because the web origin rewrites `/api/*` to the API.
 *
 * `path` starts with `/api/`, and callers encode every dynamic segment with
 * `encodeURIComponent`. Anything that would leave the API (another origin, `..` out of `/api/`)
 * throws before a request is made.
 */
function apiUrl(path: string): string {
  const browser = isBrowser()
  const base = browser ? globalThis.location.origin : apiInternalUrl()
  const url = new URL(path, base)
  if (
    !path.startsWith('/api/') ||
    url.origin !== new URL(base).origin ||
    !url.pathname.startsWith('/api/')
  ) {
    throw new Error(`API paths stay under /api/ on the API origin, got ${JSON.stringify(path)}`)
  }
  return browser ? `${url.pathname}${url.search}` : url.href
}

function isBrowser(): boolean {
  return 'window' in globalThis
}

/**
 * On the server, the `Origin` of the visitor's request, relayed to the API on a write made for
 * them. It is never set from configuration: a write that comes from a showcase page, or without
 * an `Origin`, must not reach the API with the web origin's trust.
 */
async function visitorOrigin(): Promise<string> {
  // Loaded here, on the server only: this module also runs in the browser.
  const { headers } = await import('next/headers')
  const origin = (await headers()).get('origin')
  if (origin !== publicOrigin()) throw new ForbiddenOriginError()
  return origin
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function request<T>(path: string, schema: ZodType<T>, init: RequestInit): Promise<T | null> {
  const response = await fetch(apiUrl(path), init)
  if (response.status === 404) {
    // Not awaited: with Next.js fetch caching the body is one branch of a tee, and cancelling a
    // branch only settles once the cache has read the other one, which may never happen.
    response.body?.cancel().catch(() => undefined)
    return null
  }
  const body = await readBody(response)
  if (!response.ok) throw new ApiError(response.status, body)
  return schema.parse(body)
}

/** GET a JSON resource and parse it with its shared schema. `null` means 404. */
export function apiGet<T>(path: string, schema: ZodType<T>, init?: ApiInit): Promise<T | null> {
  const headers = new Headers(init?.headers)
  headers.set('accept', 'application/json')
  return request(path, schema, { ...init, method: 'GET', headers })
}

/**
 * Send a JSON body (or none) and parse the answer with its shared schema. `null` means 404.
 *
 * On the server, it runs for a visitor's request: it relays that request's `Origin`, which the
 * API checks on every write, and throws `ForbiddenOriginError` unless it is `PUBLIC_ORIGIN`. A
 * header in `init` cannot change it. This holds under `/api/public` and `/api/auth` too, which
 * the API exempts from that check: a server-side write there for a showcase visitor is not
 * supported. The caller passes the rest it forwards for the visitor in `init.headers`, read with
 * `headers()` from `next/headers`: the `cookie`, and `x-forwarded-for`, which the API's rate
 * limits are keyed on.
 */
export async function apiSend<T>(
  method: ApiMethod,
  path: string,
  body: unknown,
  schema: ZodType<T>,
  init?: ApiInit,
): Promise<T | null> {
  const headers = new Headers(init?.headers)
  headers.set('accept', 'application/json')
  if (body !== undefined) headers.set('content-type', 'application/json')
  // A browser sets `Origin` itself and refuses to let a script change it.
  if (!isBrowser()) headers.set('origin', await visitorOrigin())
  return request(path, schema, {
    ...init,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

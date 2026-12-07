import type { ZodType } from 'zod'

import { apiInternalUrl } from './api-internal-url'

/**
 * `fetch` options, Next.js cache options (`next.tags`, `next.revalidate`) included. The method and
 * the body come from `apiGet` and `apiSend`.
 */
export type ApiInit = Omit<RequestInit, 'method' | 'body'>

export type ApiMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** A non-2xx answer other than 404. `body` is the parsed JSON, or the text if it is not JSON. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API request failed with status ${String(status)}`)
    this.name = 'ApiError'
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
  const browser = 'window' in globalThis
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
    await response.body?.cancel()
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

/** Send a JSON body (or none) and parse the answer with its shared schema. `null` means 404. */
export function apiSend<T>(
  method: ApiMethod,
  path: string,
  body: unknown,
  schema: ZodType<T>,
  init?: ApiInit,
): Promise<T | null> {
  const headers = new Headers(init?.headers)
  headers.set('accept', 'application/json')
  if (body !== undefined) headers.set('content-type', 'application/json')
  return request(path, schema, {
    ...init,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

import type { ApiErrorBody, ApiIssue } from '@etabli/shared/errors'

/** An error the caller can act on: thrown from anywhere, answered as is by the error handler. */
export class Refusal extends Error {
  constructor(
    readonly status: 400 | 404 | 409 | 413 | 415,
    readonly body: ApiErrorBody,
  ) {
    super(body.message ?? body.error)
    this.name = 'Refusal'
  }
}

/** 400 `invalid_request`, one issue per rejected value. */
export function invalidRequest(issues: ApiIssue[]): Refusal {
  return new Refusal(400, { error: 'invalid_request', issues })
}

/** 404 `not_found`: the resource does not exist, or belongs to another organization. */
export function notFound(): Refusal {
  return new Refusal(404, { error: 'not_found' })
}

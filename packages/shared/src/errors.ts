import { z } from 'zod'

/**
 * One rejected value of a request: `path` leads to it from the root of the part that failed
 * (body, query or params), such as `['services', '0', 'title']`; `[]` is the part as a whole.
 */
export const apiIssueSchema = z.object({
  path: z.array(z.string()),
  message: z.string(),
})
export type ApiIssue = z.infer<typeof apiIssueSchema>

/**
 * The body of every error answer of the API, Better Auth's routes under `/api/auth` aside.
 * `error` is a stable snake_case code (`not_found`, `bad_origin`...); `issues` comes with
 * `invalid_request`, one per rejected value.
 */
export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string().optional(),
  issues: z.array(apiIssueSchema).optional(),
})
export type ApiErrorBody = z.infer<typeof apiErrorSchema>

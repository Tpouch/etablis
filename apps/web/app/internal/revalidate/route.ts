import { createHash, timingSafeEqual } from 'node:crypto'

import { revalidateTag } from 'next/cache'
import { z } from 'zod'

// The body the API's HttpRevalidator sends. A web-internal contract, not a public one: the browser
// never posts here, so it stays next to the only code that reads it.
const bodySchema = z.object({ tags: z.array(z.string().min(1).max(256)).min(1).max(100) })

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}

/** Compares in constant time; hashing first gives both sides the same length. */
function isSecret(candidate: string | null): boolean {
  const secret = process.env.REVALIDATE_SECRET ?? ''
  if (secret === '' || candidate === null) return false
  return timingSafeEqual(sha256(candidate), sha256(secret))
}

/**
 * On-demand revalidation (build design §5.2): the API posts the cache tags of the showcase pages a
 * change made stale, such as `site:<slug>`, and the next visit renders them fresh.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSecret(request.headers.get('x-revalidate-secret'))) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return Response.json({ error: 'invalid_request' }, { status: 400 })
  }

  for (const tag of body.data.tags) {
    // `expire: 0`: the owner sees an edit on the next visit, and an ended demo is gone at once.
    revalidateTag(tag, { expire: 0 })
  }
  return Response.json({ revalidated: body.data.tags })
}

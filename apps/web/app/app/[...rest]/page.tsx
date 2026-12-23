import { notFound } from 'next/navigation'
import { connection } from 'next/server'

/**
 * Any path of the workspace that is no page. Rendered on every request, unlike the prerendered
 * 404 of the product: `proxy.ts` sends every path under /app with a script nonce, which the
 * scripts of a prerendered page do not carry.
 */
export default async function UnknownWorkspacePage() {
  await connection()
  notFound()
}

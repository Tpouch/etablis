import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { fileTypeFromBuffer } from 'file-type'
import { z } from 'zod'
import { assertStorageKey } from '../../adapters/local-disk-storage'
import type { Storage } from '../../deps'
import { orgPrefix } from '../../storage/keys'

// Only what the image pipeline writes. Never HTML or SVG, which a browser would run.
const SERVED_TYPES: ReadonlySet<string> = new Set(['image/webp', 'image/png'])

// Public keys never change content: a new upload gets a new key.
const IMMUTABLE = 'public, max-age=31536000, immutable'

const paramsSchema = z.object({
  orgId: z.string(),
  /** The rest of the key after `orgs/<orgId>/`, e.g. `public/projects/<id>/0.webp`. */
  '*': z.string(),
})

/** Public files of the showcase sites: `GET /api/files/public/<orgId>/public/...`. */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  app.get(
    '/files/public/:orgId/*',
    { schema: { params: paramsSchema } },
    async (request, reply) => {
      const file = await readPublicImage(
        app.deps.storage,
        request.params.orgId,
        request.params['*'],
      )
      if (!file) return reply.code(404).send({ error: 'not_found' })
      return reply
        .header('cache-control', IMMUTABLE)
        .header('x-content-type-options', 'nosniff')
        .type(file.mime)
        .send(file.bytes)
    },
  )
  done()
}

/**
 * The file at `orgs/<orgId>/<path>`, or `null` unless it is a public key holding a WebP or PNG
 * whose bytes match its stored type. Any other key, including a traversal, reads as missing.
 */
async function readPublicImage(
  storage: Storage,
  orgId: string,
  path: string,
): Promise<{ bytes: Buffer; mime: string } | null> {
  const key = orgPrefix(orgId) + path
  if (!path.startsWith('public/') || !isStorageKey(key)) return null
  const file = await storage.get(key)
  if (!file || !SERVED_TYPES.has(file.mime)) return null
  const detected = await fileTypeFromBuffer(file.bytes)
  return detected?.mime === file.mime ? file : null
}

function isStorageKey(key: string): boolean {
  try {
    assertStorageKey(key)
    return true
  } catch {
    return false
  }
}

export default routes

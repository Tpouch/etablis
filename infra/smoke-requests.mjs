// Requests of the CI smoke test (.github/workflows/ci.yml), sent to web the way Nginx Proxy
// Manager does: over etabli-edge, to `etabli-web:3000`, with the visitor's `Host`. Runs in a
// container on that network, from stdin, with the web image's Node:
//   docker run --rm -i --network etabli-edge -e ROOT_DOMAIN -e PHOTO_PATH <web image> \
//     node --input-type=module - < infra/smoke-requests.mjs
// Exits with 1 when a check fails. `http.request`, not `fetch`: fetch does not send a custom Host.
import { randomUUID } from 'node:crypto'
import { request } from 'node:http'

const root = process.env.ROOT_DOMAIN
const showcase = `menuiserie-lambert.${root}`
const photo = process.env.PHOTO_PATH

/**
 * @param {string} method
 * @param {string} path
 * @param {{ host?: string, headers?: Record<string, string>, body?: string }} [options]
 * @returns {Promise<{ status: number, type: string, robots: string, text: string }>}
 */
function send(method, path, { host = root, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: 'etabli-web', port: 3000, method, path, headers: { ...headers, host } },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            type: res.headers['content-type'] ?? '',
            robots: String(res.headers['x-robots-tag'] ?? ''),
            text: Buffer.concat(chunks).toString('utf8'),
          }),
        )
      },
    )
    req.on('error', reject)
    req.end(body)
  })
}

/**
 * @param {string} label
 * @param {{ status: number }} response
 * @param {boolean} ok
 */
function check(label, response, ok) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${response.status}`)
  if (!ok) process.exitCode = 1
}

const health = await send('GET', '/api/health')
check('GET /api/health through the rewrite', health, health.status === 200)

const product = await send('GET', '/')
check(`GET / on ${root}`, product, product.status === 200)
// A showcase host gets its site, server-rendered, and is kept out of search engines.
const site = await send('GET', '/', { host: showcase })
check(
  `GET / on ${showcase}`,
  site,
  site.status === 200 && site.text.includes('Menuiserie Lambert') && site.text.includes('<h1'),
)
check(`X-Robots-Tag on ${showcase}`, site, site.robots === 'noindex, nofollow')
// An unknown site answers 404 with a full French page, not Next's bare error shell.
const unknownHost = `inconnu-${randomUUID().slice(0, 8)}.${root}`
const unknown = await send('GET', '/', { host: unknownHost })
check(
  `GET / on ${unknownHost}`,
  unknown,
  unknown.status === 404 &&
    unknown.text.includes('<html lang="fr"') &&
    unknown.text.includes('<h1'),
)
check(`X-Robots-Tag on ${unknownHost}`, unknown, unknown.robots === 'noindex, nofollow')
// The revalidation endpoint is for the API on the internal network only.
const internal = await send('POST', '/internal/revalidate', { host: showcase })
check(`POST /internal/revalidate on ${showcase}`, internal, internal.status === 404)

const image = await send('GET', photo ?? '/missing')
check(`GET ${photo} (a seeded photo)`, image, image.status === 200 && image.type === 'image/webp')

// A write from a showcase page must not get the web origin's trust. Wave 1 has no workspace
// write route under /api/app yet (an unknown route is a 404 before any origin check), so this
// uses Better Auth's sign-in, which trusts only PUBLIC_ORIGIN. Wave 2 moves it to /api/app.
const signIn = (origin) =>
  send('POST', '/api/auth/sign-in/email', {
    headers: { origin, 'content-type': 'application/json' },
    // An unknown account, with a random secret: the answer only says whether the origin passed.
    body: JSON.stringify({ email: 'nobody@example.com', password: randomUUID() }),
  })
const foreign = await signIn(`https://${showcase}`)
check('POST /api/auth/sign-in/email from a showcase origin', foreign, foreign.status === 403)
// The control: from the web origin, the same request gets past the origin check.
const own = await signIn(`https://${root}`)
check('POST /api/auth/sign-in/email from the web origin', own, own.status !== 403)

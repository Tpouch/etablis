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
 * @returns {Promise<{ status: number, type: string }>}
 */
function send(method, path, { host = root, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: 'etabli-web', port: 3000, method, path, headers: { ...headers, host } },
      (res) => {
        res.resume()
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, type: res.headers['content-type'] ?? '' }),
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

// Wave 1 has no showcase page and no host routing yet: both hosts get the product page, so
// only "no 5xx" means something today (on top of the EROFS check that follows this script).
// Wave 2 tightens these to the product page and to the Lambert showcase, both 200.
const product = await send('GET', '/')
check(`GET / on ${root}`, product, product.status < 500)
const site = await send('GET', '/', { host: showcase })
check(`GET / on ${showcase}`, site, site.status < 500)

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

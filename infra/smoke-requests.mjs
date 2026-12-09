// Requests of the CI smoke test (.github/workflows/ci.yml), sent to web the way Nginx Proxy
// Manager does: over etabli-edge, to `etabli-web:3000`, with the visitor's `Host`. Runs in a
// container on that network, from stdin, with the web image's Node:
//   docker run --rm -i --network etabli-edge -e ROOT_DOMAIN -e PHOTO_PATH \
//     -v <a seed JPEG>:/smoke/photo.jpg:ro -e JPEG_FILE=/smoke/photo.jpg <web image> \
//     node --input-type=module - < infra/smoke-requests.mjs
// Exits with 1 when a check fails. `http.request`, not `fetch`: fetch does not send a custom Host.
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'

const root = process.env.ROOT_DOMAIN
const origin = `https://${root}`
const showcase = `menuiserie-lambert.${root}`
const photo = process.env.PHOTO_PATH
const jpegFile = process.env.JPEG_FILE ?? ''
// The quote request contract (packages/shared/src/quote-request.ts): five photos of 8 MiB at most.
const MAX_QUOTE_PHOTOS = 5
const MAX_PHOTO_BYTES = 8 * 1024 * 1024

/**
 * @param {string} method
 * @param {string} path
 * @param {{ host?: string, headers?: Record<string, string>, body?: string | Buffer }} [options]
 * @returns {Promise<{ status: number, type: string, robots: string, cookies: string[], text: string }>}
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
            cookies: res.headers['set-cookie'] ?? [],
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

/** @param {{ text: string }} response */
function json(response) {
  try {
    return JSON.parse(response.text)
  } catch {
    return {}
  }
}

/** `GET /` on `host` until it answers `status`, for up to `timeoutMs`; the last answer. */
async function waitFor(host, status, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  let response = await send('GET', '/', { host })
  while (response.status !== status && Date.now() < deadline) {
    await sleep(2_000)
    response = await send('GET', '/', { host })
  }
  return response
}

/**
 * `jpeg` grown to about `size` bytes with comment segments (FF FE, then a 16-bit length that
 * counts itself) right after its start marker: still a valid JPEG, decoded as the same image.
 */
function padJpeg(jpeg, size) {
  const segment = Buffer.alloc(2 + 0xffff)
  segment.writeUInt16BE(0xfffe, 0)
  segment.writeUInt16BE(0xffff, 2)
  const count = Math.floor((size - jpeg.length) / segment.length)
  return Buffer.concat([jpeg.subarray(0, 2), ...Array(count).fill(segment), jpeg.subarray(2)])
}

/** A quote request with five photos of almost 8 MiB: the largest the contract allows. */
async function largeQuoteRequest() {
  const form = new FormData()
  form.set(
    'payload',
    JSON.stringify({
      serviceId: null,
      workType: 'Autre projet',
      description: 'Smoke test : une demande avec cinq photos de près de 8 Mo chacune.',
      commune: 'Lyon',
      budget: 'unknown',
      timeframe: 'no_date',
      timeframeDependsOnOtherWork: false,
      name: 'Smoke Test',
      email: 'smoke@example.com',
      phone: '06 12 34 56 78',
      contactPreference: 'email',
      consent: true,
    }),
  )
  const jpeg = padJpeg(readFileSync(jpegFile), MAX_PHOTO_BYTES)
  for (let i = 1; i <= MAX_QUOTE_PHOTOS; i++) {
    form.append('photos', new Blob([jpeg], { type: 'image/jpeg' }), `photo-${String(i)}.jpg`)
  }
  // Encoded by a Response, which also picks the multipart boundary.
  const encoded = new Response(form)
  return {
    type: encoded.headers.get('content-type') ?? '',
    body: Buffer.from(await encoded.arrayBuffer()),
  }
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

// A demo, from start to end, across web, the API and the database. Started from the web origin,
// as the product's own button does; only the session cookie is kept, never the password.
const created = await send('POST', '/api/demo/instances', { headers: { origin } })
const cookie = created.cookies.map((line) => line.split(';')[0]).join('; ')
check('POST /api/demo/instances', created, created.status === 201 && cookie !== '')

const session = await send('GET', '/api/demo/session', { headers: { cookie } })
const organizations = json(session).organizations ?? []
check('GET /api/demo/session lists 2 businesses', session, organizations.length === 2)

// The demo's copy of a template: unlike the templates, it takes quote requests.
const copy = organizations.find(({ slug }) => slug.startsWith('menuiserie-lambert--'))
const demoHost = `${copy?.slug ?? 'menuiserie-lambert--absent'}.${root}`
const demoSite = await send('GET', '/', { host: demoHost })
check(`GET / on ${demoHost}`, demoSite, demoSite.status === 200)

// Over the 10 MB Next buffers for the proxy by default: the photos must reach the API whole.
const quote = await largeQuoteRequest()
const posted = await send('POST', `/api/public/sites/${copy?.slug ?? ''}/quote-requests`, {
  host: demoHost,
  headers: { origin: `https://${demoHost}`, 'content-type': quote.type },
  body: quote.body,
})
check(
  `POST a ${String(Math.round(quote.body.length / 1024 / 1024))} MB quote request on ${demoHost}`,
  posted,
  posted.status === 201 && /^DEV-\d{4}-\d{4}$/.test(json(posted).reference ?? ''),
)

const ended = await send('POST', '/api/demo/end', { headers: { origin, cookie } })
check('POST /api/demo/end', ended, ended.status === 204)
// Web remembers that a site exists for a minute: its host answers 404 by then.
const gone = await waitFor(demoHost, 404, 75_000)
check(`GET / on ${demoHost} once the demo ended`, gone, gone.status === 404)

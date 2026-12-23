import { parseShowcaseHost } from '@etabli/shared/host'
import { type NextRequest, NextResponse } from 'next/server'

import { apiInternalUrl } from './lib/api-internal-url'
import { isScraper } from './lib/scrapers'
import { lookUpSite } from './lib/site-lookup'
import { contentSecurityPolicy, CSP_HEADER } from './security-headers'

/**
 * The pages of a showcase site, as seen on its host. Any other path is rewritten all the same, to
 * the `[...rest]` page that shows the site's 404, but with a 404 status.
 */
export const SITE_PAGES: ReadonlySet<string> = new Set([
  '/',
  '/services',
  '/realisations',
  '/zone',
  '/devis',
  '/devis/confirmation',
  '/mentions-legales',
  '/confidentialite',
])

/** Served on a showcase host whose site does not exist (`app/sites/%5Fintrouvable`). */
const UNKNOWN_SITE_PATH = '/sites/_introuvable'

/** The icons of `app/`, the same on every host. */
const ICONS: ReadonlySet<string> = new Set(['/icon.svg', '/apple-icon.png'])

function notFound(): NextResponse {
  return new NextResponse('Not found', { status: 404 })
}

/** The API will not say whether the site exists, for now: rate-limited, or failing. */
function unavailable(retryAfterSeconds: number): NextResponse {
  return new NextResponse(
    'Ce site est momentanément indisponible. Réessayez dans quelques instants.',
    {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Retry-After': String(retryAfterSeconds),
        'Cache-Control': 'no-store',
      },
    },
  )
}

/** Paths a showcase host passes through untouched: the API rewrite and Next's own files. */
function isPassThrough(pathname: string): boolean {
  return pathname.startsWith('/api/') || pathname.startsWith('/_next/')
}

/**
 * Renders a page with a script nonce of its own. Next reads the nonce from the policy in the
 * request headers, and puts it on every script of the page. Only for pages rendered on every
 * request: a prerendered one has no nonce in its HTML, and none of its inline scripts would run.
 */
function respondWithNonce(
  request: NextRequest,
  respond: (init: { request: { headers: Headers } }) => NextResponse,
): NextResponse {
  const policy = contentSecurityPolicy({
    isProd: process.env.NODE_ENV !== 'development',
    nonce: btoa(crypto.randomUUID()),
  })
  const headers = new Headers(request.headers)
  headers.set(CSP_HEADER, policy)
  const response = respond({ request: { headers } })
  response.headers.set(CSP_HEADER, policy)
  return response
}

function isWorkspace(pathname: string): boolean {
  return pathname === '/app' || pathname.startsWith('/app/')
}

async function showcaseResponse(request: NextRequest, slug: string): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl
  // Sent to the API from here, not by the next.config rewrite: Next drops the proxy's response
  // headers on an external rewrite, and the robots header must reach the photos too.
  if (pathname.startsWith('/api/')) {
    return NextResponse.rewrite(new URL(`${pathname}${search}`, apiInternalUrl()))
  }
  if (pathname.startsWith('/_next/') || ICONS.has(pathname)) return NextResponse.next()
  // Decided here, before any render: Next only sends a `notFound()` rendered at request time as
  // its bare error shell, and a rendered 404 must not depend on the route cache either.
  const site = await lookUpSite(slug, request.headers.get('x-forwarded-for'))
  if (site.kind === 'unavailable') return unavailable(site.retryAfterSeconds)
  if (site.kind === 'missing') {
    return respondWithNonce(request, (init) =>
      NextResponse.rewrite(new URL(UNKNOWN_SITE_PATH, request.url), { ...init, status: 404 }),
    )
  }
  const url = request.nextUrl.clone()
  url.pathname = `/sites/${slug}${pathname === '/' ? '' : pathname}`
  const status = SITE_PAGES.has(pathname) ? undefined : 404
  return respondWithNonce(request, (init) => NextResponse.rewrite(url, { ...init, status }))
}

/** The Easter egg, `app/(product)/cafe`: a page cannot choose its own status. */
function teapot(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL('/cafe', request.url), { status: 418 })
}

function rootResponse(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl
  if (pathname === '/sites' || pathname.startsWith('/sites/')) {
    return NextResponse.rewrite(new URL('/404', request.url))
  }
  if (pathname === '/cafe') return teapot(request)
  if (isWorkspace(pathname)) {
    return respondWithNonce(request, (init) => NextResponse.next(init))
  }
  return NextResponse.next()
}

/**
 * Host routing (build design §5.2). A showcase host `<slug>.<ROOT_DOMAIN>` is served from the
 * internal `/sites/<slug>` routes, which the root host never exposes; any other host gets a 404.
 *
 * `/internal/*` answers only on a host that is neither: the web service's own name on the internal
 * network, which the API calls directly. Nginx Proxy Manager also blocks it (infra/RUNBOOK.md).
 * In development, where the API calls `localhost:3000`, it answers on the root host too.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const rootDomain = process.env.ROOT_DOMAIN ?? 'localhost'
  const host = parseShowcaseHost(request.headers.get('host') ?? '', rootDomain)
  const { pathname } = request.nextUrl
  const internal = pathname.startsWith('/internal/')
  // In development (ROOT_DOMAIN=localhost) the API calls the web server on the root host itself.
  const internalHost =
    host.kind === 'invalid' || (host.kind === 'root' && rootDomain === 'localhost')
  if (internal && internalHost) return NextResponse.next()
  // Not on the API: a proxy that caches the photos would serve the teapot to everyone.
  if (!pathname.startsWith('/api/') && isScraper(request.headers.get('user-agent'))) {
    return teapot(request)
  }

  switch (host.kind) {
    case 'showcase': {
      const response = internal ? notFound() : await showcaseResponse(request, host.slug)
      // Every showcase business is fictional: nothing on its host may be indexed.
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
      return response
    }
    case 'root':
      return internal ? notFound() : rootResponse(request)
    case 'invalid':
      return isPassThrough(pathname) ? NextResponse.next() : notFound()
  }
}

export const config = {
  // Everything but Next's build assets, dotted paths included: on a showcase host, a missing
  // `/logo.png` gets the site's 404 and the robots header too.
  matcher: ['/((?!_next/static/).*)'],
}

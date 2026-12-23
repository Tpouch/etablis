export const CSP_HEADER = 'Content-Security-Policy'

/**
 * The Content Security Policy of a page. Next inlines scripts in every page it renders, so
 * `script-src 'self'` alone would block them. There are two policies:
 *
 * - With a `nonce`, for the pages rendered on every request (`proxy.ts`): only the scripts Next
 *   marked with that nonce run, and those they load. An injected script does not run.
 * - Without one, for the prerendered pages: their HTML is the same for everybody, so it cannot hold
 *   a nonce, and `'unsafe-inline'` lets every inline script run. There, the policy does NOT stop an
 *   injected inline script. It still blocks scripts, requests and forms to any other origin.
 *   Next's `experimental.sri` does not help: it hashes the script files, not the inline scripts.
 *
 * Neither policy stops injected styles: `'unsafe-inline'` is needed by the `style` attributes that
 * carry the accent of a business, which a nonce cannot cover.
 */
export function contentSecurityPolicy({
  isProd,
  nonce,
}: Readonly<{ isProd: boolean; nonce?: string }>): string {
  const scripts =
    nonce === undefined ? ["'self'", "'unsafe-inline'"] : [`'nonce-${nonce}'`, "'strict-dynamic'"]
  // React rebuilds server error stacks with `eval`, in development only.
  if (!isProd) scripts.push("'unsafe-eval'")
  return [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline'",
    `script-src ${scripts.join(' ')}`,
    "frame-src 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join('; ')
}

/**
 * The headers of every response, whatever its host. `proxy.ts` replaces the policy where it can use
 * a nonce. HSTS is not here: Nginx Proxy Manager, which holds the certificates, sends it.
 */
export function securityHeaders({
  isProd,
}: Readonly<{ isProd: boolean }>): { key: string; value: string }[] {
  return [
    { key: CSP_HEADER, value: contentSecurityPolicy({ isProd }) },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ]
}

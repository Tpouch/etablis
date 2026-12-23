import { MAX_PHOTO_BYTES, MAX_QUOTE_PHOTOS } from '@etabli/shared/quote-request'
import type { NextConfig } from 'next'
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants'
import { fileURLToPath } from 'node:url'

import { BAIT_PATH } from './components/product/links'
import { apiInternalUrl } from './lib/api-internal-url'
import { securityHeaders } from './security-headers'

// The repo has a single .env, at its root; CI and containers have none. Variables already set in
// the environment win. Not `@next/env`: Next has already loaded apps/web with it, and it caches
// that first load, so a second `loadEnvConfig` for the root would read nothing.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}

// With a proxy, Next buffers every request body up to this size (10 MB by default), for the proxy
// and for whatever serves the request after it, the `/api` rewrites included; the rest is cut off,
// with only a warning. A quote request carries up to five photos of 8 MiB each: room for them, plus
// 2 MiB for its other fields and the multipart framing.
const MAX_REQUEST_BODY_BYTES = MAX_QUOTE_PHOTOS * MAX_PHOTO_BYTES + 2 * 1024 * 1024

export default function nextConfig(phase: string): NextConfig {
  // `next build` writes rewrites into the build output, so the target is frozen at build time:
  // setting API_INTERNAL_URL only when the server starts changes nothing.
  const apiUrl = apiInternalUrl(phase === PHASE_PRODUCTION_BUILD)
  return {
    // The container image runs `server.js` from `.next/standalone`, with only the traced files.
    output: 'standalone',
    experimental: { proxyClientMaxBodySize: MAX_REQUEST_BODY_BYTES },
    turbopack: {
      rules: {
        '*.css': {
          loaders: ['@tailwindcss/turbopack'],
          as: '*.css',
        },
      },
    },
    // Every host and every path: the rewritten showcase pages and the 404s included.
    headers() {
      const isProd = phase !== PHASE_DEVELOPMENT_SERVER
      return Promise.resolve([{ source: '/:path*', headers: securityHeaders({ isProd }) }])
    },
    redirects() {
      return Promise.resolve([{ source: BAIT_PATH, destination: '/cafe', permanent: false }])
    },
    // The browser only talks to the web origin: the API is reached through this rewrite.
    rewrites() {
      return Promise.resolve([{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }])
    },
  }
}

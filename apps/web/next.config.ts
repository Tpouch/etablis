import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { fileURLToPath } from 'node:url'

// The repo has a single .env, at its root; CI and containers have none. Variables already set in
// the environment win. Not `@next/env`: Next has already loaded apps/web with it, and it caches
// that first load, so a second `loadEnvConfig` for the root would read nothing.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}

const DEV_API_INTERNAL_URL = 'http://localhost:4000'

/**
 * Where the `/api/*` rewrite sends requests. `next build` writes rewrites into the build output,
 * so the target is frozen at build time: setting API_INTERNAL_URL only when the server starts
 * changes nothing. A production build without it would silently proxy to localhost, so it fails.
 */
function apiInternalUrl(phase: string): string {
  const url = (process.env.API_INTERNAL_URL ?? '').trim()
  if (url !== '') return url.endsWith('/') ? url.slice(0, -1) : url
  if (phase === PHASE_PRODUCTION_BUILD) {
    throw new Error(
      'API_INTERNAL_URL must be set for `next build` and `next typegen` (run by pnpm typecheck): ' +
        'the /api rewrite target is frozen into the build. In development, run `pnpm env:init`.',
    )
  }
  return DEV_API_INTERNAL_URL
}

export default function nextConfig(phase: string): NextConfig {
  const apiUrl = apiInternalUrl(phase)
  return {
    turbopack: {
      rules: {
        '*.css': {
          loaders: ['@tailwindcss/turbopack'],
          as: '*.css',
        },
      },
    },
    // The browser only talks to the web origin: the API is reached through this rewrite.
    rewrites() {
      return Promise.resolve([{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }])
    },
  }
}

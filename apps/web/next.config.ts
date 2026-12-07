import type { NextConfig } from 'next'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { fileURLToPath } from 'node:url'

import { apiInternalUrl } from './lib/api-internal-url'

// The repo has a single .env, at its root; CI and containers have none. Variables already set in
// the environment win. Not `@next/env`: Next has already loaded apps/web with it, and it caches
// that first load, so a second `loadEnvConfig` for the root would read nothing.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}

export default function nextConfig(phase: string): NextConfig {
  // `next build` writes rewrites into the build output, so the target is frozen at build time:
  // setting API_INTERNAL_URL only when the server starts changes nothing.
  const apiUrl = apiInternalUrl(phase === PHASE_PRODUCTION_BUILD)
  return {
    // The container image runs `server.js` from `.next/standalone`, with only the traced files.
    output: 'standalone',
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

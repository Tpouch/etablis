import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'

// The repo has a single .env, at its root; CI and containers have none. Variables already set in
// the environment win. Not `@next/env`: Next has already loaded apps/web with it, and it caches
// that first load, so a second `loadEnvConfig` for the root would read nothing.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}

const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000'

const nextConfig: NextConfig = {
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
    return [{ source: '/api/:path*', destination: `${apiInternalUrl}/api/:path*` }]
  },
}

export default nextConfig

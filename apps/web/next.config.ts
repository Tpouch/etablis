import { loadEnvConfig } from '@next/env'
import type { NextConfig } from 'next'
import { fileURLToPath } from 'node:url'

// The repo has a single .env, at its root. Variables already set in the environment win.
loadEnvConfig(fileURLToPath(new URL('../..', import.meta.url)))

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

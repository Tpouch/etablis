import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The database password and the secrets come from the root .env; CI sets them itself.
const rootEnv = fileURLToPath(new URL('.env', import.meta.url))
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv)
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required: run `pnpm env:init`')

// Not the ports of `pnpm dev`, which may keep running.
const webPort = process.env.E2E_WEB_PORT ?? '3300'
const apiPort = process.env.E2E_API_PORT ?? '4300'
const webOrigin = `http://localhost:${webPort}`
const apiOrigin = `http://localhost:${apiPort}`

// Never the developer's data: a database and a storage folder of their own, emptied by each run.
const databaseUrl = new URL(process.env.DATABASE_URL)
databaseUrl.pathname = '/etabli_e2e'
const storageDir = fileURLToPath(new URL('var/e2e-storage', import.meta.url))

const stack = { PUBLIC_ORIGIN: webOrigin, ROOT_DOMAIN: 'localhost' }

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  // The retry only tells a flaky test from a broken one: both fail the run.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: Boolean(process.env.CI),
  workers: 2,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: webOrigin,
    actionTimeout: 10_000,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: [
        'pnpm --filter @etabli/api exec tsx test/e2e-database.ts',
        'pnpm db:migrate',
        'pnpm db:seed',
        'pnpm --filter @etabli/api start',
      ].join(' && '),
      url: `${apiOrigin}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: {
        ...stack,
        NODE_ENV: 'development',
        PORT: apiPort,
        DATABASE_URL: databaseUrl.toString(),
        STORAGE_DIR: storageDir,
        WEB_INTERNAL_URL: webOrigin,
        DEMO_SWEEP_ENABLED: 'false',
      },
    },
    {
      name: 'web',
      // The production build is what ships. Its data cache would outlive the database it came from.
      command: [
        'rm -rf apps/web/.next/cache/fetch-cache',
        'pnpm --filter @etabli/web build',
        `pnpm --filter @etabli/web exec next start --port ${webPort}`,
      ].join(' && '),
      url: `${webOrigin}/api/health`,
      timeout: 300_000,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: { ...stack, NODE_ENV: 'production', API_INTERNAL_URL: apiOrigin },
    },
  ],
})

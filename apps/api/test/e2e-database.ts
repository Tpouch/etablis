import { rm } from 'node:fs/promises'
import { loadEnv } from '../src/env'
import { withAdmin } from './global-setup'

// First step of the API under test in playwright.config.ts: an empty database and storage folder,
// so that no run sees what an earlier one left. The migrations and the seed come next.
const E2E_DATABASE = 'etabli_e2e'
const E2E_STORAGE = /[\\/]e2e-storage$/

const { DATABASE_URL, STORAGE_DIR } = loadEnv()
// Both are deleted: never those of a developer, whatever the environment says.
if (new URL(DATABASE_URL).pathname !== `/${E2E_DATABASE}` || !E2E_STORAGE.test(STORAGE_DIR)) {
  throw new Error(`Refusing to empty anything but ${E2E_DATABASE} and its e2e-storage folder`)
}

await withAdmin(DATABASE_URL, async (admin) => {
  await admin.query(`drop database if exists "${E2E_DATABASE}" with (force)`)
  await admin.query(`create database "${E2E_DATABASE}"`)
})
await rm(STORAGE_DIR, { recursive: true, force: true })

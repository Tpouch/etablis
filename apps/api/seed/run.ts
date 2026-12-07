import { fileURLToPath } from 'node:url'
import { LocalDiskStorage } from '../src/adapters/local-disk-storage'
import { createDb } from '../src/db/client'
import { loadEnv } from '../src/env'
import { seedTemplates } from './seed'

// Entry point of `pnpm db:seed` and, bundled as dist/seed/run.js, of the seed in the API image:
// writes the template businesses into the database and the storage folder the API serves. Safe to
// run again: it resets the templates to the same content.
// The photos sit next to this file in both cases: seed/photos, and dist/seed/photos (build.mjs).
const photosDir = fileURLToPath(new URL('photos', import.meta.url))
const env = loadEnv()
const { db, close } = createDb(env.DATABASE_URL)
try {
  await seedTemplates({ db, storage: new LocalDiskStorage(env.STORAGE_DIR) }, { photosDir })
} finally {
  await close()
}

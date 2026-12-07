import { LocalDiskStorage } from '../src/adapters/local-disk-storage'
import { createDb } from '../src/db/client'
import { loadEnv } from '../src/env'
import { seedTemplates } from './seed'

// Entry point of `pnpm db:seed`: writes the template businesses into the database and the storage
// folder the API serves. Safe to run again: it resets the templates to the same content.
const env = loadEnv()
const { db, close } = createDb(env.DATABASE_URL)
try {
  await seedTemplates({ db, storage: new LocalDiskStorage(env.STORAGE_DIR) })
} finally {
  await close()
}

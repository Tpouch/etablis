import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { createDb } from './client'

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

/** Applies every pending migration of `drizzle/`. Safe to run repeatedly. */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const { db, close } = createDb(databaseUrl)
  try {
    await migrate(db, { migrationsFolder })
  } finally {
    await close()
  }
}

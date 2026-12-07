import { sql } from 'drizzle-orm'
import { afterAll, inject } from 'vitest'
import { createDb, type Db } from '../src/db/client'
import { withDatabase } from './global-setup'

let connection: ReturnType<typeof createDb> | undefined

/** This Vitest worker's own database, migrated and cloned by test/global-setup.ts. */
export function getTestDb(): Db {
  if (!connection) {
    const name = `${inject('testDatabasePrefix')}_${process.env.VITEST_POOL_ID ?? '1'}`
    connection = createDb(withDatabase(inject('testDatabaseUrl'), name))
  }
  return connection.db
}

/** Empties every table, so each test starts from a blank database. */
export async function truncateAll(db: Db): Promise<void> {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return
  const tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(', ')
  await db.execute(sql.raw(`truncate table ${tables} restart identity cascade`))
}

afterAll(async () => {
  await connection?.close()
  connection = undefined
})

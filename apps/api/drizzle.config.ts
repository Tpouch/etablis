import { defineConfig } from 'drizzle-kit'

// Only `drizzle-kit generate` uses this file: it diffs the schema against the
// previous snapshots and needs no database. Migrations are applied by
// `src/db/migrate.ts`, so the database URL never has to be read here.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  strict: true,
  verbose: true,
})

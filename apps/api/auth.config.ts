import { drizzle } from 'drizzle-orm/node-postgres'
import { createAuth } from './src/auth/auth'
import * as schema from './src/db/schema'
import { loadEnv } from './src/env'

// Entry point for the Better Auth CLI only (`pnpm auth:generate`), which needs a
// module exporting `auth`. It reads the configuration to emit the Drizzle tables
// and never connects to a database, so every value here is a placeholder.
const placeholder = 'schema-generation-only'.padEnd(32, '-')

export const auth = createAuth(
  drizzle.mock({ schema }),
  loadEnv({
    DATABASE_URL: 'postgres://unused',
    BETTER_AUTH_SECRET: placeholder,
    REVALIDATE_SECRET: placeholder,
  }),
)

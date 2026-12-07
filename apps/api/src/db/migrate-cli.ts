import { loadEnv } from '../env'
import { runMigrations } from './migrate'

// Entry point of `pnpm db:migrate`.
await runMigrations(loadEnv().DATABASE_URL)

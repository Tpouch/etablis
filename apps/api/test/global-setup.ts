import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Client } from 'pg'
import type { TestProject } from 'vitest/node'
import { runMigrations } from '../src/db/migrate'

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URL of the cluster; tests swap in their own database name. */
    testDatabaseUrl: string
    /** Prefix of this run's databases, unique per test run. */
    testDatabasePrefix: string
  }
}

// `etabli_test_<pid>_<random>_<suffix>`: the pid tells whether the run is still alive.
const TEST_DATABASE = /^etabli_test_(\d+)_[a-z0-9]+_/

// Integration tests never touch the dev database. Each run gets its own prefix
// (several worktrees and agents share one Postgres), each Vitest worker its own
// database, cloned from a template that is migrated once per run.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url))
  if (!process.env.DATABASE_URL && existsSync(rootEnv)) process.loadEnvFile(rootEnv)
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL is required to run the API tests')

  const prefix = `etabli_test_${String(process.pid)}_${randomBytes(4).toString('hex')}`
  const template = `${prefix}_template`
  const workers = Math.max(project.config.maxWorkers, project.globalConfig.maxWorkers)

  await withAdmin(databaseUrl, async (admin) => {
    // Runs killed before their teardown leave databases behind.
    await dropDatabases(admin, staleTestDatabases(await testDatabases(admin), isAlive))
    try {
      await admin.query(`create database "${template}"`)
      await runMigrations(withDatabase(databaseUrl, template))
      for (let id = 1; id <= workers; id++) {
        await admin.query(`create database "${prefix}_${String(id)}" template "${template}"`)
      }
    } catch (error) {
      await dropDatabases(admin, await testDatabases(admin, prefix))
      throw error
    }
  })

  project.provide('testDatabaseUrl', databaseUrl)
  project.provide('testDatabasePrefix', prefix)

  return () =>
    withAdmin(databaseUrl, async (admin) => {
      await dropDatabases(admin, await testDatabases(admin, prefix))
    })
}

export function withDatabase(url: string, database: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

/** Test databases whose run, identified by its pid, is no longer alive on this host. */
export function staleTestDatabases(names: string[], alive: (pid: number) => boolean): string[] {
  return names.filter((name) => {
    const pid = TEST_DATABASE.exec(name)?.[1]
    return pid !== undefined && !alive(Number(pid))
  })
}

export async function withAdmin(url: string, run: (admin: Client) => Promise<void>): Promise<void> {
  const admin = new Client({ connectionString: withDatabase(url, 'postgres') })
  await admin.connect()
  try {
    await run(admin)
  } finally {
    await admin.end()
  }
}

async function testDatabases(admin: Client, prefix = 'etabli_test'): Promise<string[]> {
  const { rows } = await admin.query<{ datname: string }>(
    'select datname from pg_database where datname like $1',
    [`${prefix}\\_%`],
  )
  return rows.map(({ datname }) => datname)
}

async function dropDatabases(admin: Client, names: string[]): Promise<void> {
  for (const name of names) await admin.query(`drop database if exists "${name}" with (force)`)
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: the process exists but belongs to another user.
    return error instanceof Error && 'code' in error && error.code === 'EPERM'
  }
}

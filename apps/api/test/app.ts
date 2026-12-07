import type { FastifyInstance } from 'fastify'
import { afterAll } from 'vitest'
import { buildApp } from '../src/app'
import { createAuth } from '../src/auth/auth'
import type { AppDeps } from '../src/deps'
import { type Env, loadEnv } from '../src/env'
import { getTestDatabaseUrl, getTestDb } from './db'
import { FakeMailArchive, InMemoryStorage, RecordingMailer, RecordingRevalidator } from './fakes'

const apps: FastifyInstance[] = []

export function testEnv(): Env {
  const secret = 'test-only-not-a-secret'.padEnd(32, '-')
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: getTestDatabaseUrl(),
    BETTER_AUTH_SECRET: secret,
    REVALIDATE_SECRET: secret,
    DEMO_SWEEP_ENABLED: 'false',
  })
}

/**
 * The real app on this worker's test database, with in-memory adapters. Pass an
 * override to keep a handle on a fake, e.g. `createTestApp({ mailer })` with a
 * `RecordingMailer`. Apps are closed after the test file.
 */
export async function createTestApp(
  overrides: Partial<AppDeps> = {},
): Promise<{ app: FastifyInstance; deps: AppDeps }> {
  const env = overrides.env ?? testEnv()
  const db = overrides.db ?? getTestDb()
  const deps: AppDeps = {
    env,
    db,
    auth: createAuth(db, env),
    storage: new InMemoryStorage(),
    mailer: new RecordingMailer(),
    mailArchive: new FakeMailArchive(),
    revalidator: new RecordingRevalidator(),
    now: () => new Date(),
    ...overrides,
  }
  const app = await buildApp(deps)
  apps.push(app)
  return { app, deps }
}

afterAll(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

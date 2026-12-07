import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { initEnv, run, SECRET_KEYS } from './init-env.mjs'

function readEnv(dir: string): Map<string, string> {
  const entries = readFileSync(join(dir, '.env'), 'utf8')
    .split('\n')
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line): [string, string] => {
      const separator = line.indexOf('=')
      return [line.slice(0, separator), line.slice(separator + 1)]
    })
  return new Map(entries)
}

describe('initEnv', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'etabli-env-'))
    copyFileSync(join(import.meta.dirname, '..', '.env.example'), join(dir, '.env.example'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('creates .env with every secret filled', () => {
    expect(initEnv(dir)).toBe(true)

    const env = readEnv(dir)
    for (const key of SECRET_KEYS) {
      expect(env.get(key)).toMatch(/^[0-9a-f]{64}$/)
    }
    const password = env.get('POSTGRES_PASSWORD') ?? ''
    expect(env.get('DATABASE_URL')).toBe(`postgres://etabli:${password}@localhost:5432/etabli`)
    expect([...env.values()]).not.toContain('')
  })

  it('never overwrites an existing .env', () => {
    initEnv(dir)
    const first = readFileSync(join(dir, '.env'), 'utf8')

    expect(initEnv(dir)).toBe(false)
    expect(readFileSync(join(dir, '.env'), 'utf8')).toBe(first)
  })

  it('reports what it did without printing any secret', () => {
    expect(run(dir)).toBe('Created .env with generated local secrets.')
    expect(run(dir)).toBe('.env already exists, left unchanged.')
  })
})

// @ts-check
// Creates the root .env from .env.example, with freshly generated local secrets.
// An existing .env is never touched, and the generated values are never printed.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SECRET_KEYS = ['POSTGRES_PASSWORD', 'BETTER_AUTH_SECRET', 'REVALIDATE_SECRET']

const secret = () => randomBytes(32).toString('hex')

/**
 * @param {string} rootDir directory holding .env.example
 * @returns {boolean} true when .env was created, false when it already existed
 */
export function initEnv(rootDir) {
  const envPath = join(rootDir, '.env')
  if (existsSync(envPath)) return false

  const password = secret()
  /** @type {Record<string, string>} */
  const values = {
    POSTGRES_PASSWORD: password,
    BETTER_AUTH_SECRET: secret(),
    REVALIDATE_SECRET: secret(),
    DATABASE_URL: `postgres://etabli:${password}@localhost:5432/etabli`,
  }

  const emptyKeys = new RegExp(`^(${Object.keys(values).join('|')})=$`, 'gm')
  const template = readFileSync(join(rootDir, '.env.example'), 'utf8')
  const content = template.replaceAll(
    emptyKeys,
    (_line, /** @type {string} */ key) => `${key}=${values[key]}`,
  )
  // 'wx' fails instead of overwriting if .env appeared in the meantime.
  writeFileSync(envPath, content, { flag: 'wx', mode: 0o600 })
  return true
}

/**
 * @param {string} rootDir directory holding .env.example
 * @returns {string} what happened, without any secret value
 */
export function run(rootDir) {
  return initEnv(rootDir)
    ? 'Created .env with generated local secrets.'
    : '.env already exists, left unchanged.'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(run(resolve(dirname(fileURLToPath(import.meta.url)), '..')))
}

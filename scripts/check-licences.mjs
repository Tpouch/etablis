// @ts-check
// Fails when a dependency's licence is neither permissive nor approved for that package by
// docs/adr/0003-approved-licence-exceptions.md. Production and development dependencies are
// checked apart, so a dev-only exception fails as soon as the package reaches production. The
// devDependencies of the apps count as shipped: esbuild and Next bundle what the code imports.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/**
 * Permissive licences, compatible with the project's PolyForm Noncommercial licence.
 * MIT-0 is MIT without the attribution clause (nodemailer uses it).
 */
export const ALLOWED_LICENCES = new Set([
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'CC0-1.0',
  'ISC',
  'MIT',
  'MIT-0',
])

/**
 * @typedef {object} Exception
 * @property {string} name package name; a trailing `*` matches any suffix (platform builds)
 * @property {string} licence the licence approved for it
 * @property {boolean} [devOnly] approved for development dependencies only
 * @property {string} [via] for a dev-only package, the one devDependency of the apps allowed to
 *   bring it: their other devDependencies count as shipped
 */

/** @type {readonly Exception[]} The packages approved by ADR 0003, with their platform builds. */
export const EXCEPTIONS = [
  { name: 'lightningcss', licence: 'MPL-2.0' },
  // Its native binary, published as one package per platform: lightningcss-<os>-<arch>.
  ...['android', 'darwin', 'freebsd', 'linux', 'win32'].map((os) => ({
    name: `lightningcss-${os}-*`,
    licence: 'MPL-2.0',
  })),
  { name: '@img/sharp-libvips-*', licence: 'LGPL-3.0-or-later' },
  { name: 'caniuse-lite', licence: 'CC-BY-4.0' },
  { name: 'axe-core', licence: 'MPL-2.0', devOnly: true, via: 'vitest-axe' },
]

/**
 * @typedef {object} LicensedPackage
 * @property {string} name
 * @property {string[]} versions
 */

/** @typedef {Record<string, LicensedPackage[]>} LicenceReport output of `pnpm licenses list --json` */

/**
 * @typedef {object} ListedDependency
 * @property {string} version
 * @property {Record<string, ListedDependency>} [dependencies]
 */

/**
 * @typedef {object} ListedProject one project of `pnpm list --json --dev --depth Infinity`
 * @property {string} name
 * @property {Record<string, ListedDependency>} [devDependencies]
 */

/** The apps whose devDependencies can end up bundled in what ships. */
export const APPS = ['@etabli/api', '@etabli/web']

/**
 * Whether an SPDX expression only needs permissive licences. Handles `A OR B` and `A AND B`; a
 * nested expression fails closed, to be reviewed by hand.
 * @param {string} expression
 */
export function isAllowed(expression) {
  const trimmed = expression.trim()
  const flat = trimmed.startsWith('(') && trimmed.endsWith(')') ? trimmed.slice(1, -1) : trimmed
  if (/[()]/.test(flat)) return false
  return flat
    .split(' OR ')
    .some((choice) => choice.split(' AND ').every((id) => ALLOWED_LICENCES.has(id.trim())))
}

/**
 * @param {string} pattern
 * @param {string} name
 */
function matches(pattern, name) {
  return pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : name === pattern
}

/**
 * @param {LicenceReport} report
 * @param {'prod' | 'dev'} scope which dependencies the report lists
 * @returns {string[]} one line per package whose licence is not allowed
 */
export function findViolations(report, scope) {
  return Object.entries(report).flatMap(([licence, packages]) =>
    packages
      .filter(
        ({ name }) =>
          !isAllowed(licence) &&
          !EXCEPTIONS.some(
            (exception) =>
              matches(exception.name, name) &&
              exception.licence === licence &&
              (scope === 'dev' || !exception.devOnly),
          ),
      )
      .map(({ name, versions }) => `${name}@${versions.join(', ')}: ${licence} (${scope})`),
  )
}

/**
 * Names of the packages the apps' devDependencies bring, except through `skip`. pnpm lists the
 * dependencies of a package once and marks its later occurrences `deduped`, so the whole graph
 * is read first, then walked.
 * @param {ListedProject[]} projects
 * @param {string} [skip]
 * @returns {Set<string>}
 */
export function reachable(projects, skip) {
  /** @type {Map<string, Set<string>>} */
  const graph = new Map()
  /** @param {Record<string, ListedDependency> | undefined} dependencies */
  const read = (dependencies) => {
    for (const [name, dependency] of Object.entries(dependencies ?? {})) {
      const children = graph.get(`${name}@${dependency.version}`) ?? new Set()
      graph.set(`${name}@${dependency.version}`, children)
      for (const [child, { version }] of Object.entries(dependency.dependencies ?? {})) {
        children.add(`${child}@${version}`)
      }
      read(dependency.dependencies)
    }
  }
  for (const project of projects) read(project.devDependencies)

  const queue = projects.flatMap(({ devDependencies = {} }) =>
    Object.entries(devDependencies)
      .filter(([name]) => name !== skip)
      .map(([name, { version }]) => `${name}@${version}`),
  )
  const seen = new Set()
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...(graph.get(id) ?? []))
  }
  return new Set([...seen].map((id) => id.slice(0, id.lastIndexOf('@'))))
}

/**
 * @param {ListedProject[]} projects the apps, with their devDependencies
 * @returns {string[]} one line per dev-only package the apps could ship
 */
export function findShippedDevOnly(projects) {
  return EXCEPTIONS.filter(({ devOnly }) => devOnly).flatMap(({ name: pattern, licence, via }) =>
    [...reachable(projects, via)]
      .filter((name) => matches(pattern, name))
      .map((name) => `${name}: ${licence} (dev only, but an app devDependency brings it)`),
  )
}

/**
 * Runs the pnpm that runs this script (`pnpm licences:check`) by its path, with no lookup in the
 * PATH, and parses its JSON output.
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @param {typeof spawnSync} spawn
 */
function pnpmJson(args, env, spawn) {
  const pnpm = env.npm_execpath
  if (!pnpm) throw new Error('Run this script with `pnpm licences:check`.')
  const result = spawn(process.execPath, [pnpm, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error(`pnpm ${args[0]} failed:\n${result.stderr}`)
  return JSON.parse(result.stdout)
}

/**
 * @param {'prod' | 'dev'} scope
 * @param {NodeJS.ProcessEnv} [env]
 * @param {typeof spawnSync} [spawn]
 * @returns {LicenceReport}
 */
export function licenceReport(scope, env = process.env, spawn = spawnSync) {
  return pnpmJson(['licenses', 'list', '--recursive', '--json', `--${scope}`], env, spawn)
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @param {typeof spawnSync} [spawn]
 * @returns {ListedProject[]}
 */
export function appDevTree(env = process.env, spawn = spawnSync) {
  const filters = APPS.flatMap((app) => ['--filter', app])
  return pnpmJson(['list', '--json', '--dev', '--depth', 'Infinity', ...filters], env, spawn)
}

/**
 * @typedef {object} Sources
 * @property {(scope: 'prod' | 'dev') => LicenceReport} licences
 * @property {() => ListedProject[]} appDevTree
 */

/** @type {Sources} */
const PNPM = { licences: (scope) => licenceReport(scope), appDevTree: () => appDevTree() }

/**
 * @param {Sources} [sources]
 * @returns {string[]} the violations of every scope
 */
export function run(sources = PNPM) {
  return [
    .../** @type {const} */ (['prod', 'dev']).flatMap((scope) =>
      findViolations(sources.licences(scope), scope),
    ),
    ...findShippedDevOnly(sources.appDevTree()),
  ]
}

/**
 * @param {Sources} [sources]
 * @param {Pick<Console, 'log' | 'error'>} [output]
 * @returns {number} the exit code: 1 when a licence is not allowed
 */
export function main(sources = PNPM, output = console) {
  const violations = run(sources)
  if (violations.length === 0) {
    output.log('Every dependency licence is allowed.')
    return 0
  }
  output.error('Licences outside the allowlist and docs/adr/0003-approved-licence-exceptions.md:')
  for (const line of violations) output.error(`  ${line}`)
  return 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main()

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import {
  appDevTree,
  EXCEPTIONS,
  findShippedDevOnly,
  findViolations,
  isAllowed,
  licenceReport,
  main,
  reachable,
  run,
} from './check-licences.mjs'

const pkg = (name: string) => ({ name, versions: ['1.0.0'] })

interface Listed {
  version: string
  dependencies?: Record<string, Listed>
}
const dep = (dependencies?: Record<string, Listed>): Listed => ({ version: '1.0.0', dependencies })
const app = (devDependencies: Record<string, Listed>) => ({ name: '@etabli/web', devDependencies })
const sources = (report: Record<string, ReturnType<typeof pkg>[]>, tree = [app({})]) => ({
  licences: () => report,
  appDevTree: () => tree,
})

describe('isAllowed', () => {
  it('allows permissive licences only', () => {
    expect(isAllowed('MIT')).toBe(true)
    expect(isAllowed('BlueOak-1.0.0')).toBe(true)
    expect(isAllowed('GPL-3.0-only')).toBe(false)
    expect(isAllowed('Unknown')).toBe(false)
  })

  it('reads OR as a choice and AND as a requirement', () => {
    expect(isAllowed('(MIT OR GPL-3.0-only)')).toBe(true)
    expect(isAllowed('MIT AND ISC')).toBe(true)
    expect(isAllowed('MIT AND GPL-3.0-only')).toBe(false)
  })

  it('fails closed on a nested expression', () => {
    expect(isAllowed('(MIT OR GPL-3.0-only) AND (ISC OR MIT)')).toBe(false)
  })
})

describe('findViolations', () => {
  it('reports each package whose licence is not allowed', () => {
    const report = { MIT: [pkg('fastify')], 'GPL-3.0-only': [pkg('copyleft')] }

    expect(findViolations(report, 'prod')).toEqual(['copyleft@1.0.0: GPL-3.0-only (prod)'])
  })

  it('accepts an approved package under its approved licence only', () => {
    const report = {
      'CC-BY-4.0': [pkg('caniuse-lite'), pkg('other-data')],
      'LGPL-3.0-or-later': [pkg('@img/sharp-libvips-linux-x64')],
      'GPL-3.0-only': [pkg('lightningcss')],
    }

    expect(findViolations(report, 'prod')).toEqual([
      'other-data@1.0.0: CC-BY-4.0 (prod)',
      'lightningcss@1.0.0: GPL-3.0-only (prod)',
    ])
  })

  it('accepts a dev-only exception in development dependencies only', () => {
    const report = { 'MPL-2.0': [pkg('axe-core'), pkg('lightningcss-linux-x64-gnu')] }

    expect(findViolations(report, 'dev')).toEqual([])
    expect(findViolations(report, 'prod')).toEqual(['axe-core@1.0.0: MPL-2.0 (prod)'])
  })

  it('approves the platform builds of a package, not any name that starts like it', () => {
    const report = { 'MPL-2.0': [pkg('lightningcss-darwin-arm64'), pkg('lightningcss-cli')] }

    expect(findViolations(report, 'prod')).toEqual(['lightningcss-cli@1.0.0: MPL-2.0 (prod)'])
  })
})

describe('licenceReport', () => {
  const env = { npm_execpath: '/opt/pnpm/bin/pnpm.cjs' }

  it('runs the pnpm that runs the script, by its path, and parses its JSON', () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: '{"MIT":[]}', stderr: '' }))

    expect(licenceReport('dev', env, spawn as never)).toEqual({ MIT: [] })
    expect(spawn).toHaveBeenCalledWith(
      process.execPath,
      ['/opt/pnpm/bin/pnpm.cjs', 'licenses', 'list', '--recursive', '--json', '--dev'],
      expect.objectContaining({ encoding: 'utf8' }),
    )
  })

  it('fails when pnpm fails', () => {
    const spawn = () => ({ status: 1, stdout: '', stderr: 'no lockfile' })

    expect(() => licenceReport('prod', env, spawn as never)).toThrow(/no lockfile/)
  })

  it('needs to run under pnpm', () => {
    expect(() => licenceReport('prod', {})).toThrow(/pnpm licences:check/)
  })
})

describe('appDevTree', () => {
  it("lists the apps' devDependencies with their whole tree", () => {
    const spawn = vi.fn(() => ({ status: 0, stdout: '[]', stderr: '' }))

    expect(appDevTree({ npm_execpath: '/opt/pnpm/bin/pnpm.cjs' }, spawn as never)).toEqual([])
    expect(spawn).toHaveBeenCalledWith(
      process.execPath,
      [
        '/opt/pnpm/bin/pnpm.cjs',
        ...['list', '--json', '--dev', '--depth', 'Infinity'],
        ...['--filter', '@etabli/api', '--filter', '@etabli/web'],
      ],
      expect.objectContaining({ encoding: 'utf8' }),
    )
  })
})

describe('reachable', () => {
  it('follows a package pnpm lists as deduped to the dependencies it listed first', () => {
    const tree = [
      app({
        'vitest-axe': dep({ shared: dep({ 'axe-core': dep() }) }),
        bundled: dep({ shared: { version: '1.0.0' } }),
      }),
    ]

    expect(reachable(tree, 'vitest-axe')).toEqual(new Set(['bundled', 'shared', 'axe-core']))
  })
})

describe('findShippedDevOnly', () => {
  it('lets a dev-only package reach the apps only through the tool ADR 0003 names', () => {
    expect(findShippedDevOnly([app({ 'vitest-axe': dep({ 'axe-core': dep() }) })])).toEqual([])
  })

  it('treats the other devDependencies of the apps as shipped', () => {
    const tree = [app({ 'some-ui-kit': dep({ 'axe-core': dep() }) })]

    expect(findShippedDevOnly(tree)).toEqual([
      'axe-core: MPL-2.0 (dev only, but an app devDependency brings it)',
    ])
  })
})

describe('run', () => {
  it('checks the production and the development dependencies, and what the apps ship', () => {
    const scopes: string[] = []
    const violations = run({
      licences: (scope) => {
        scopes.push(scope)
        return { 'MPL-2.0': [pkg('axe-core')] }
      },
      appDevTree: () => [app({ 'axe-core': dep() })],
    })

    expect(scopes).toEqual(['prod', 'dev'])
    expect(violations).toEqual([
      'axe-core@1.0.0: MPL-2.0 (prod)',
      'axe-core: MPL-2.0 (dev only, but an app devDependency brings it)',
    ])
  })
})

describe('main', () => {
  const output = () => ({ log: vi.fn(), error: vi.fn() })

  it('exits with 0 when every licence is allowed', () => {
    const out = output()

    expect(main(sources({ MIT: [pkg('fastify')] }), out)).toBe(0)
    expect(out.log).toHaveBeenCalledWith('Every dependency licence is allowed.')
  })

  it('lists the violations and exits with 1 otherwise', () => {
    const out = output()

    expect(main(sources({ 'GPL-3.0-only': [pkg('copyleft')] }), out)).toBe(1)
    expect(out.error).toHaveBeenCalledWith('  copyleft@1.0.0: GPL-3.0-only (prod)')
  })
})

describe('EXCEPTIONS', () => {
  // The ADR's table: | `package` | licence | pulled in by |
  const adr = readFileSync(
    join(import.meta.dirname, '..', 'docs', 'adr', '0003-approved-licence-exceptions.md'),
    'utf8',
  )
  const approved = [...adr.matchAll(/^\| `([^`]+)` +\| ([^|]+?) +\| ([^|]+?) +\|$/gm)].map(
    ([, name = '', licence = '', pulledBy = '']) => ({
      name,
      licence,
      pulledBy,
      devOnly: pulledBy.includes('dev only'),
    }),
  )

  it('matches the packages approved by ADR 0003', () => {
    expect(approved.length).toBeGreaterThan(0)
    for (const { name, licence, devOnly } of approved) {
      expect(EXCEPTIONS, name).toContainEqual(
        devOnly ? expect.objectContaining({ name, licence, devOnly }) : { name, licence },
      )
    }
  })

  it('lets a dev-only package in through the tool the ADR names for it', () => {
    for (const { name, via } of EXCEPTIONS.filter(({ devOnly }) => devOnly)) {
      const row = approved.find((entry) => entry.name === name)
      expect(row?.pulledBy, name).toContain(`\`${via ?? ''}\``)
    }
  })

  it('adds nothing but the platform builds of an approved package', () => {
    for (const { name, licence } of EXCEPTIONS) {
      const base = approved.find(
        (entry) => entry.name === name || name.startsWith(`${entry.name}-`),
      )
      expect(base?.licence, name).toBe(licence)
    }
  })
})

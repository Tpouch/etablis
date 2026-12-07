// @vitest-environment node
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

// Spied before the config is imported, so the developer's own .env stays out of the tests.
const loadEnvFile = vi.hoisted(() =>
  vi.spyOn(process, 'loadEnvFile').mockImplementation(() => undefined),
)

await import('./next.config')
// Vitest clears mocks before each test: keep the calls made while importing the config.
const envFilesLoaded = loadEnvFile.mock.calls.map(([path]) => path)

describe('next config', () => {
  it('loads the root .env', () => {
    expect(envFilesLoaded).toEqual([fileURLToPath(new URL('../../.env', import.meta.url))])
  })
})

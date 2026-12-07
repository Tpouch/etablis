import { defineConfig } from 'vitest/config'

// Lets `vitest` at the root (and editor integrations) run every package with its own config.
export default defineConfig({
  test: {
    projects: ['apps/*', 'packages/*', 'scripts'],
  },
})

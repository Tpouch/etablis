import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'scripts',
    coverage: {
      include: ['*.mjs'],
      reporter: ['text', 'lcov'],
    },
  },
})

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'shared',
    coverage: {
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
    },
  },
})

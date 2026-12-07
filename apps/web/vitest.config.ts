import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'web',
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      include: ['**/*.{ts,tsx}'],
      exclude: ['.next/**', '**/*.config.ts', 'vitest.setup.ts'],
      reporter: ['text', 'lcov'],
    },
  },
})

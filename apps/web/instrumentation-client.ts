import { config } from 'zod/v4/core'

// Runs before any schema is created. Zod otherwise tries `new Function` to compile its parsers:
// the CSP blocks it and Zod falls back, but each page then reports a policy violation.
config({ jitless: true })

// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import { ISOLATION_SAMPLE, ISOLATION_SAMPLE_FILE } from './isolation-sample'

it('shows the code the API runs', () => {
  const source = readFileSync(
    new URL(`../../../../${ISOLATION_SAMPLE_FILE}`, import.meta.url),
    'utf8',
  )

  expect(source).toContain(ISOLATION_SAMPLE)
})

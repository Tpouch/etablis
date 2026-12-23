import { expect, it, vi } from 'vitest'

import UnknownWorkspacePage from './page'

const connection = vi.hoisted(() => vi.fn())
vi.mock('next/server', () => ({ connection }))

it('answers 404, once a request is there', async () => {
  await expect(UnknownWorkspacePage()).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404')

  expect(connection).toHaveBeenCalledOnce()
})

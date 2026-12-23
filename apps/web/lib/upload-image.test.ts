import { MAX_PHOTO_BYTES } from '@etabli/shared/quote-request'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { uploadImage } from './upload-image'

const send = vi.fn<typeof fetch>()
const image = (type = 'image/png', size = 4) => {
  const file = new File(['logo'], 'logo', { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}
const upload = (file = image()) =>
  uploadImage('/api/app/site/logo', 'logo', file, ['image/png', 'image/webp'], { role: 'after' })

beforeEach(() => {
  vi.stubGlobal('fetch', send)
})
afterEach(() => {
  vi.unstubAllGlobals()
  send.mockReset()
})

describe('uploadImage', () => {
  it('sends the image with its fields first, as the API reads them', async () => {
    send.mockResolvedValue(Response.json({}))

    await expect(upload()).resolves.toBeNull()

    const [path, init] = send.mock.lastCall ?? []
    expect([path, init?.method]).toEqual(['/api/app/site/logo', 'POST'])
    expect([...(init?.body as FormData).keys()]).toEqual(['role', 'logo'])
  })

  it.each([
    [image('image/svg+xml'), /image PNG ou WebP/],
    [image('image/png', MAX_PHOTO_BYTES + 1), /trop lourde/],
  ])('refuses an image the API would, without sending it', async (file, reason) => {
    await expect(upload(file)).resolves.toMatch(reason)
    expect(send).not.toHaveBeenCalled()
  })

  it.each([
    [409, { error: 'too_many_project_photos', message: '10 photos au plus.' }, '10 photos au plus'],
    [409, {}, 'a échoué'],
    [401, {}, 'session a expiré'],
    [404, {}, "n'existe plus"],
    [413, {}, 'trop lourde'],
    [415, {}, 'illisible'],
    [429, {}, 'quelques minutes'],
    [500, {}, 'a échoué'],
  ])('explains an answer %i', async (status, body, message) => {
    send.mockResolvedValue(Response.json(body, { status }))

    await expect(upload()).resolves.toContain(message)
  })

  it('explains a network failure', async () => {
    send.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(upload()).resolves.toContain('a échoué')
  })
})

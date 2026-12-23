import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepPhotos } from './step-photos'
import { stubBlobUrls } from './test-photos'

function photo(name: string, size = 1, type = 'image/jpeg'): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

const MEGABYTE = 1024 * 1024

function renderPhotos() {
  const onContinue = vi.fn()
  function Harness() {
    const [photos, setPhotos] = useState<File[]>([])
    return (
      <StepPhotos
        photos={photos}
        onPhotosChange={setPhotos}
        onContinue={onContinue}
        onBack={vi.fn()}
      />
    )
  }
  const { container } = render(<Harness />)
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  if (input === null) throw new Error('No file input')
  // The browser's own `accept` filter can be bypassed, by a drop for instance.
  return { input, onContinue, user: userEvent.setup({ applyAccept: false }) }
}

function shownPhotos(): (string | null)[] {
  return screen.queryAllByRole('img').map((image) => image.getAttribute('alt'))
}

describe('StepPhotos', () => {
  let restore: () => void
  beforeEach(() => {
    restore = stubBlobUrls()
  })
  afterEach(() => {
    restore()
  })

  it('refuses a 6th photo and keeps the first five', async () => {
    const { input, user } = renderPhotos()
    const names = ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg']
    await user.upload(
      input,
      names.map((name) => photo(name)),
    )

    expect(shownPhotos()).toEqual(names.slice(0, 5))
    expect(screen.getByRole('alert').textContent).toBe('Vous pouvez joindre 5 photos au plus.')
  })

  it('refuses a photo of 9 MB, not one of exactly 8', async () => {
    const { input, user } = renderPhotos()
    await user.upload(input, [photo('max.jpg', 8 * MEGABYTE), photo('lourde.jpg', 9 * MEGABYTE)])

    expect(shownPhotos()).toEqual(['max.jpg'])
    expect(screen.getByRole('alert').textContent).toBe('lourde.jpg dépasse 8\u00A0Mo.')
  })

  it('refuses a file that is not a photo', async () => {
    const { input, user } = renderPhotos()
    await user.upload(input, photo('plan.pdf', 1, 'application/pdf'))

    expect(shownPhotos()).toEqual([])
    expect(screen.getByRole('alert').textContent).toBe(
      "plan.pdf n'est pas une photo JPG, PNG ou WebP.",
    )

    await user.upload(input, photo('mur.jpg'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each(['Continuer', 'Passer cette étape'])('goes on without a photo: %s', async (name) => {
    const { onContinue, user } = renderPhotos()
    await user.click(screen.getByRole('button', { name }))

    expect(onContinue).toHaveBeenCalledOnce()
  })
})

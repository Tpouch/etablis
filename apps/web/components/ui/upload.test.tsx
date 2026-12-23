import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest'
import { axe } from 'vitest-axe'

import { Upload } from './upload'

function photo(name: string): File {
  return new File(['photo'], name, { type: 'image/jpeg', lastModified: 1 })
}

function ControlledUpload({ initial = [] }: { initial?: File[] }) {
  const [files, setFiles] = useState<File[]>(initial)
  return <Upload files={files} onChange={setFiles} />
}

// jsdom implements neither: they are defined for this file only, so that they can be spied on.
const urlHasBlobs = 'createObjectURL' in URL

describe('Upload', () => {
  let revoke: MockInstance<typeof URL.revokeObjectURL>

  beforeAll(() => {
    if (urlHasBlobs) return
    Object.assign(URL, { createObjectURL: () => '', revokeObjectURL: () => undefined })
  })
  afterAll(() => {
    if (urlHasBlobs) return
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  beforeEach(() => {
    let next = 0
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${String((next += 1))}`)
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function previewUrl(name: string): string {
    return screen.getByRole('img', { name }).getAttribute('src') ?? ''
  }

  it('names the file input after the visible drop zone text and describes the limits', async () => {
    const { container } = render(<ControlledUpload />)

    const input = screen.getByLabelText<HTMLInputElement>(
      'Glissez vos photos ici ou parcourez vos fichiers',
    )
    expect(input.type).toBe('file')
    expect(input.multiple).toBe(true)
    expect(input.accept).toBe('image/jpeg,image/png,image/webp')
    const hintId = input.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(hintId)?.textContent).toBe(
      'JPG, PNG ou WebP, 5 photos max, 8 Mo par photo',
    )
    expect((await axe(container)).violations).toEqual([])
  })

  it('adds the chosen files to the current ones and previews them', async () => {
    const { container } = render(<ControlledUpload initial={[photo('salon.jpg')]} />)

    const input = screen.getByLabelText('Glissez vos photos ici ou parcourez vos fichiers')
    await userEvent.upload(input, [photo('combles.jpg'), photo('escalier.jpg')])

    expect(screen.getByText('3 photos sur 5')).toBeTruthy()
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual([
      'salon.jpg',
      'combles.jpg',
      'escalier.jpg',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it('ignores a file that is already in the list', async () => {
    render(<ControlledUpload initial={[photo('salon.jpg')]} />)

    const input = screen.getByLabelText('Glissez vos photos ici ou parcourez vos fichiers')
    await userEvent.upload(input, photo('salon.jpg'))

    expect(screen.getByText('1 photo sur 5')).toBeTruthy()
  })

  it('removes a photo with its labelled button', async () => {
    render(<ControlledUpload initial={[photo('salon.jpg'), photo('combles.jpg')]} />)

    await userEvent.click(screen.getByRole('button', { name: 'Retirer salon.jpg' }))

    expect(screen.queryByRole('img', { name: 'salon.jpg' })).toBeNull()
    expect(screen.getByRole('img', { name: 'combles.jpg' })).toBeTruthy()
    expect(screen.getByText('1 photo sur 5')).toBeTruthy()
  })

  it('gives focus back to the file input once a photo is removed', async () => {
    render(<ControlledUpload initial={[photo('salon.jpg')]} />)

    screen.getByRole('button', { name: 'Retirer salon.jpg' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(document.activeElement).toBe(
      screen.getByLabelText('Glissez vos photos ici ou parcourez vos fichiers'),
    )
  })

  it('keeps each preview URL alive under Strict Mode', () => {
    render(<ControlledUpload initial={[photo('salon.jpg')]} />, { reactStrictMode: true })

    const url = previewUrl('salon.jpg')
    expect(url).toMatch(/^blob:/)
    expect(revoke).not.toHaveBeenCalledWith(url)
  })

  it('revokes the preview URL of a removed photo', async () => {
    render(<ControlledUpload initial={[photo('salon.jpg'), photo('combles.jpg')]} />)
    const salon = previewUrl('salon.jpg')
    const combles = previewUrl('combles.jpg')

    await userEvent.click(screen.getByRole('button', { name: 'Retirer salon.jpg' }))

    expect(revoke).toHaveBeenCalledWith(salon)
    expect(revoke).not.toHaveBeenCalledWith(combles)
  })

  it('revokes every preview URL when it unmounts', () => {
    const { unmount } = render(<ControlledUpload initial={[photo('salon.jpg')]} />)
    const salon = previewUrl('salon.jpg')

    unmount()

    expect(revoke).toHaveBeenCalledWith(salon)
  })

  it('announces the photo count from an empty list on', () => {
    render(<ControlledUpload />)

    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull()
  })

  it('accepts files dropped on the zone', () => {
    const onChange = vi.fn()
    render(<Upload files={[]} onChange={onChange} max={5} />)

    fireEvent.drop(screen.getByText('Glissez vos photos ici'), {
      dataTransfer: { files: [photo('porte.jpg')] },
    })

    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ name: 'porte.jpg' })])
  })

  it('passes every added file on, so the caller can refuse the ones over the limit', async () => {
    const onChange = vi.fn()
    const five = ['a', 'b', 'c', 'd', 'e'].map((name) => photo(`${name}.jpg`))
    render(<Upload files={five} onChange={onChange} max={5} />)

    await userEvent.upload(
      screen.getByLabelText('Glissez vos photos ici ou parcourez vos fichiers'),
      photo('f.jpg'),
    )

    expect(onChange).toHaveBeenCalledWith([...five, expect.objectContaining({ name: 'f.jpg' })])
  })

  it('links an error to the input and reads it out', async () => {
    const { container } = render(
      <Upload files={[]} onChange={vi.fn()} max={5} error="5 photos au maximum." />,
    )

    const input = screen.getByLabelText('Glissez vos photos ici ou parcourez vos fichiers')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ')
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain(
      '5 photos au maximum.',
    )
    expect(screen.getByRole('alert').textContent).toBe('5 photos au maximum.')
    expect((await axe(container)).violations).toEqual([])
  })
})

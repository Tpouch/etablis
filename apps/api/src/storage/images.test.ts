import { readFile } from 'node:fs/promises'
import { MAX_PHOTO_BYTES, PHOTO_MIME_TYPES } from '@etabli/shared/quote-request'
import sharp, { type Sharp } from 'sharp'
import { describe, expect, it } from 'vitest'
import { ImageTooLargeError, processImage, processLogo, UnsupportedImageError } from './images'

const fixture = (name: string) => readFile(new URL(`../../test/fixtures/${name}`, import.meta.url))

// The EXIF tag pointing at the GPS block (GPSInfo, 0x8825), in either byte order.
const hasGpsInfoTag = (exif: Buffer) =>
  exif.includes(Buffer.from([0x88, 0x25])) || exif.includes(Buffer.from([0x25, 0x88]))

function solidImage(width: number, height: number): Sharp {
  return sharp({ create: { width, height, channels: 3, background: '#8a6a48' } })
}

describe('processImage', () => {
  it('drops EXIF, GPS included, and re-encodes as WebP', async () => {
    // A 48x32 JPEG with GPS coordinates and EXIF orientation 6 (rotated 90°).
    const input = await fixture('gps.jpg')
    const before = await sharp(input).metadata()
    expect(before.exif && hasGpsInfoTag(before.exif)).toBe(true)

    const image = await processImage(input)

    const after = await sharp(image.bytes).metadata()
    expect(after.exif).toBeUndefined()
    expect(after.format).toBe('webp')
    expect(image.mime).toBe('image/webp')
    // The orientation is applied to the pixels before the metadata goes.
    expect([image.width, image.height]).toEqual([32, 48])
  })

  it('shrinks the longest edge to 2000 px', async () => {
    const input = await solidImage(4000, 3000).jpeg().toBuffer()

    const image = await processImage(input)

    expect([image.width, image.height]).toEqual([2000, 1500])
    const { width, height } = await sharp(image.bytes).metadata()
    expect([width, height]).toEqual([2000, 1500])
  })

  it('never enlarges a small image', async () => {
    const image = await processImage(await solidImage(300, 200).png().toBuffer())

    expect([image.width, image.height]).toEqual([300, 200])
  })

  it('honours a smaller max edge', async () => {
    const image = await processImage(await solidImage(1200, 600).webp().toBuffer(), {
      maxEdge: 400,
    })

    expect([image.width, image.height]).toEqual([400, 200])
  })

  it.each(PHOTO_MIME_TYPES)('accepts %s, as the quote form does', async (mime) => {
    const format = ({ 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' } as const)[
      mime
    ]
    const input = await solidImage(20, 10).toFormat(format).toBuffer()

    await expect(processImage(input)).resolves.toMatchObject({ width: 20, height: 10 })
  })

  it('rejects HTML disguised as a JPEG', async () => {
    await expect(processImage(await fixture('fake.jpg'))).rejects.toThrow(UnsupportedImageError)
  })

  it('rejects SVG', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>')

    await expect(processImage(svg)).rejects.toThrow(UnsupportedImageError)
  })

  it('rejects a format that is an image but not an accepted one', async () => {
    const gif = await solidImage(10, 10).gif().toBuffer()

    await expect(processImage(gif)).rejects.toThrow(UnsupportedImageError)
    await expect(processImage(gif)).rejects.toThrow(
      'Format non pris en charge. Utilisez une image JPG, PNG ou WebP.',
    )
  })

  it('rejects a truncated JPEG', async () => {
    const jpeg = await solidImage(400, 300).jpeg().toBuffer()

    await expect(processImage(jpeg.subarray(0, 200))).rejects.toThrow(UnsupportedImageError)
  })

  it('rejects a file over the size limit before reading it', async () => {
    const input = Buffer.alloc(9 * 1024 * 1024)
    expect(input.length).toBeGreaterThan(MAX_PHOTO_BYTES)

    await expect(processImage(input)).rejects.toThrow(ImageTooLargeError)
  })
})

describe('processLogo', () => {
  it('accepts a PNG, keeps its transparency and caps it at 600 px', async () => {
    const png = await sharp({
      create: { width: 1200, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer()

    const logo = await processLogo(png)

    expect(logo.mime).toBe('image/webp')
    expect([logo.width, logo.height]).toEqual([600, 200])
    expect((await sharp(logo.bytes).metadata()).hasAlpha).toBe(true)
  })

  it('rejects a JPEG', async () => {
    const jpeg = await solidImage(100, 100).jpeg().toBuffer()

    await expect(processLogo(jpeg)).rejects.toThrow(UnsupportedImageError)
    await expect(processLogo(jpeg)).rejects.toThrow(
      'Format non pris en charge. Utilisez un logo PNG ou WebP.',
    )
  })

  it('rejects SVG', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

    await expect(processLogo(svg)).rejects.toThrow(UnsupportedImageError)
  })
})

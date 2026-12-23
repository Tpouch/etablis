import sharp from 'sharp'

export interface UploadFile {
  field: string
  bytes: Buffer
}

/** The multipart body a workspace form sends: its text fields, then its files. */
export function uploadForm(files: UploadFile[], fields: Record<string, string> = {}): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.append(name, value)
  for (const { field, bytes } of files) {
    data.append(field, new Blob([new Uint8Array(bytes)], { type: 'image/png' }), 'image.png')
  }
  return data
}

/** A small PNG of one colour: another colour gives another stored file. */
export function png(background: string): Promise<Buffer> {
  return sharp({ create: { width: 8, height: 6, channels: 3, background } })
    .png()
    .toBuffer()
}

/** Test helper: jsdom has no blob URLs, which the photo previews need. Returns the undo. */
export function stubBlobUrls(): () => void {
  if ('createObjectURL' in URL) return () => undefined
  Object.assign(URL, { createObjectURL: () => 'blob:photo', revokeObjectURL: () => undefined })
  return () => {
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
}

'use client'

import type { PhotoMimeType } from '@etabli/shared/quote-request'
import { useId } from 'react'

export type ImageButtonProps = {
  label: string
  accept: readonly PhotoMimeType[]
  pending: boolean
  onPick: (file: File) => void
}

/** A button that opens the file picker. An image is sent as soon as it is picked. */
export function ImageButton({ label, accept, pending, onPick }: Readonly<ImageButtonProps>) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={`relative flex h-11 w-fit shrink-0 cursor-pointer items-center border border-border-subtle bg-elevated px-4 text-label-s transition-colors hover:border-border-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${pending ? 'opacity-50' : ''}`}
    >
      {pending ? 'Envoi en cours…' : label}
      <input
        id={id}
        type="file"
        accept={accept.join(',')}
        // Not `disabled`: the field would lose the focus while the image is sent.
        aria-disabled={pending}
        onClick={(event) => {
          if (pending) event.preventDefault()
        }}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file !== undefined) onPick(file)
          // Lets the user pick the same file again.
          event.target.value = ''
        }}
        className="sr-only"
      />
    </label>
  )
}

'use client'

import {
  formatNames,
  MAX_PHOTO_BYTES,
  MAX_QUOTE_PHOTOS,
  PHOTO_MIME_TYPES,
} from '@etabli/shared/quote-request'
import { Plus, Upload as UploadIcon, X } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'

export type UploadProps = {
  files: File[]
  /**
   * Receives the whole new list. Files over `max`, too big or of the wrong type are passed on too:
   * the caller validates them with the shared schema and shows the reason through `error`.
   */
  onChange: (files: File[]) => void
  max?: number
  accept?: string
  hint?: string
  /** Marks the input invalid. On submit, the form moves focus to the first invalid field. */
  error?: string
}

const MEGABYTE = 1024 * 1024

const FORMATS = formatNames(PHOTO_MIME_TYPES)

/** Tells two picked photos apart: `Upload` never lists the same file twice. */
export function fileKey(file: File): string {
  return `${file.name}-${String(file.size)}-${String(file.lastModified)}`
}

function photoCount(count: number, max: number): string {
  return `${String(count)} ${count > 1 ? 'photos' : 'photo'} sur ${String(max)}`
}

/** Photo drop zone with previews and removal (Figma 6:85 and 6:110). */
export function Upload({
  files,
  onChange,
  max = MAX_QUOTE_PHOTOS,
  accept = PHOTO_MIME_TYPES.join(','),
  hint = `${FORMATS}, ${String(max)} photos max, ${String(MAX_PHOTO_BYTES / MEGABYTE)} Mo par photo`,
  error,
}: Readonly<UploadProps>) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function add(added: FileList | null) {
    if (added === null || added.length === 0) return
    const known = new Set(files.map(fileKey))
    const fresh = Array.from(added).filter((file) => !known.has(fileKey(file)))
    if (fresh.length > 0) onChange([...files, ...fresh])
  }

  const describedBy = [`${id}-hint`, error === undefined ? null : `${id}-error`]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="flex flex-col gap-6">
      <label
        htmlFor={`${id}-input`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(event) => {
          // Moving over a child of the zone is not leaving it.
          const to = event.relatedTarget
          if (to instanceof Node && event.currentTarget.contains(to)) return
          setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          add(event.dataTransfer.files)
        }}
        className={`flex cursor-pointer flex-col items-center gap-3 border-[1.5px] border-dashed p-8 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
          error === undefined ? 'border-border-strong' : 'border-error'
        } ${dragging ? 'bg-sunken' : 'bg-surface'}`}
      >
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="file"
          multiple
          accept={accept}
          aria-labelledby={`${id}-title ${id}-browse`}
          aria-describedby={describedBy}
          aria-invalid={error === undefined ? undefined : true}
          onChange={(event) => {
            add(event.target.files)
            // Lets the visitor pick the same file again after removing it.
            event.target.value = ''
          }}
          className="sr-only"
        />
        <span className="flex size-13 items-center justify-center text-text">
          <UploadIcon size={22} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span id={`${id}-title`} className="text-heading-s text-text">
          Glissez vos photos ici
        </span>
        <span id={`${id}-browse`} className="text-label-s text-brand-strong">
          ou parcourez vos fichiers
        </span>
        <span id={`${id}-hint`} className="text-body-s text-text-secondary">
          {hint}
        </span>
      </label>

      {error !== undefined && (
        // An alert: it appears as soon as a file is refused, with no submit to move the focus.
        <p id={`${id}-error`} role="alert" className="-mt-3 text-body-s text-error">
          {error}
        </p>
      )}

      {/* Mounted from the start, so that the first photo added is announced too. */}
      <p aria-live="polite" className="text-label-s text-text-secondary empty:sr-only">
        {files.length > 0 ? photoCount(files.length, max) : ''}
      </p>

      {files.length > 0 && (
        <ul className="-mt-3 flex flex-wrap gap-3">
          {files.map((file) => (
            <li key={fileKey(file)}>
              <Thumb
                file={file}
                onRemove={() => {
                  onChange(files.filter((other) => other !== file))
                  // The removed button takes the focus with it: keep keyboard users in place.
                  inputRef.current?.focus()
                }}
              />
            </li>
          ))}
          {Array.from(
            { length: Math.max(0, max - files.length) },
            (_, index) => files.length + index + 1,
          ).map((slot) => (
            <li key={slot}>
              {/* A mouse shortcut to the same input: keyboard users already reach it above. */}
              <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => inputRef.current?.click()}
                className="flex size-24 items-center justify-center border-[1.5px] border-dashed border-border-strong text-text-secondary hover:bg-sunken"
              >
                <Plus size={20} strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A picked photo, before it is sent. Fills its parent, which sets the size. */
export function PhotoPreview({ file }: Readonly<{ file: File }>) {
  // The ref creates the preview URL and revokes it on detach, so Strict Mode's second attach still
  // gets a live one. Memoised on the file, so a re-render does not reload the image.
  const preview = useCallback(
    (image: HTMLImageElement | null) => {
      if (image === null) return
      const url = URL.createObjectURL(file)
      image.src = url
      return () => {
        URL.revokeObjectURL(url)
      }
    },
    [file],
  )
  // A local blob preview: nothing for next/image to optimise.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={file.name} ref={preview} className="absolute inset-0 size-full object-cover" />
}

function Thumb({ file, onRemove }: Readonly<{ file: File; onRemove: () => void }>) {
  return (
    <div className="relative size-24 overflow-hidden bg-sunken">
      <PhotoPreview file={file} />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Retirer ${file.name}`}
        className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center bg-scrim text-text-inverse hover:bg-inverse"
      >
        <X size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  )
}

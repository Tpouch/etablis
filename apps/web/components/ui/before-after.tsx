'use client'

import { NBSP } from '@etabli/shared/labels'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'

import { Photo } from './photo'

export type BeforeAfterProps = {
  /** Source of the before photo, on the left. */
  before: string
  /** Source of the after photo, on the right. */
  after: string
  /** Describes the project; each photo adds ", avant" or ", après". */
  alt: string
  sizes?: string
  /** Sizes the frame; defaults to the Figma ratios (350 x 420 mobile, 1360 x 640 desktop). */
  className?: string
}

const STEP = 5
const PAGE_STEP = 10
/** Size of the handle, which is also the size of the native thumb (`size-14`). */
const HANDLE_PX = 56

/**
 * Where the split is drawn. A native range keeps its thumb centre half a thumb inside each edge,
 * so the clip edge, the rule and the handle follow that same track and stay under the pointer.
 */
function splitAt(position: number): string {
  return `calc(${String(HANDLE_PX / 2)}px + (100% - ${String(HANDLE_PX)}px) * ${String(position)} / 100)`
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value))
}

/** The key presses the slider handles itself, so that every browser moves by the same steps. */
function nextPosition(key: string, position: number): number | null {
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(position - STEP)
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(position + STEP)
    case 'PageDown':
      return clamp(position - PAGE_STEP)
    case 'PageUp':
      return clamp(position + PAGE_STEP)
    case 'Home':
      return 0
    case 'End':
      return 100
    default:
      return null
  }
}

/**
 * Before/after slider (Figma 32:4651). A native range input covers the photos: it takes the
 * pointer and the keyboard, and the after photo is clipped from the left at its value.
 */
export function BeforeAfter({
  before,
  after,
  alt,
  sizes = '(min-width: 1440px) 1360px, 100vw',
  className = 'aspect-[5/6] md:aspect-[17/8]',
}: Readonly<BeforeAfterProps>) {
  const [position, setPosition] = useState(50)

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const next = nextPosition(event.key, position)
    if (next === null) return
    event.preventDefault()
    setPosition(next)
  }

  // Percentages in `--split` resolve where it is used: the frame, the after photo and the handle
  // all have the frame's width.
  const frame: CSSProperties & { '--split': string } = { '--split': splitAt(position) }
  const afterClip: CSSProperties = { clipPath: 'inset(0 0 0 var(--split))' }
  const left: CSSProperties = { left: 'var(--split)' }

  return (
    <div className={`relative overflow-hidden bg-sunken select-none ${className}`} style={frame}>
      <div className="absolute inset-0">
        <Photo src={before} alt={`${alt}, avant`} sizes={sizes} className="size-full" />
      </div>
      <div data-after className="absolute inset-0" style={afterClip}>
        <Photo src={after} alt={`${alt}, après`} sizes={sizes} className="size-full" />
      </div>

      <span className="absolute top-5 left-5 bg-inverse px-2.5 py-1.5 text-label-s text-text-inverse">
        Avant
      </span>
      <span className="absolute top-5 right-5 bg-inverse px-2.5 py-1.5 text-label-s text-text-inverse">
        Après
      </span>

      <input
        type="range"
        min={0}
        max={100}
        value={position}
        aria-label="Comparer avant et après"
        aria-valuetext={`${String(position)}${NBSP}% avant`}
        onChange={(event) => {
          setPosition(clamp(event.target.valueAsNumber))
        }}
        onKeyDown={onKeyDown}
        className="peer absolute inset-0 size-full cursor-ew-resize appearance-none opacity-0 [&::-moz-range-thumb]:size-14 [&::-webkit-slider-thumb]:size-14 [&::-webkit-slider-thumb]:appearance-none"
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-brand"
        style={left}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 bg-brand text-on-brand peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-0 peer-focus-visible:outline-text-inverse"
        style={left}
      >
        <ArrowLeft size={18} strokeWidth={1.8} />
        <ArrowRight size={18} strokeWidth={1.8} />
      </span>
    </div>
  )
}

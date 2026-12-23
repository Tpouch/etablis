import Image, { type StaticImageData } from 'next/image'

export type DeviceFrameProps = {
  /**
   * An imported file, never a path under `public/`: Next's image optimizer reads those through
   * `proxy.ts` without a `Host`, and gets a 404.
   */
  src: StaticImageData
  alt: string
  sizes: string
  /** For a screen above the fold: fetched first, instead of lazily. */
  priority?: boolean
  /** Sizes the frame, with an aspect ratio, so the screen never shifts the layout. */
  className: string
}

/**
 * A screen of the product in a thin graphite frame (Figma "Écran"). The screen fills the frame
 * from its top left corner, where an interface starts, and what overflows is cut.
 */
export function DeviceFrame({
  src,
  alt,
  sizes,
  priority = false,
  className,
}: Readonly<DeviceFrameProps>) {
  return (
    <div className={`relative overflow-hidden border border-border-strong bg-canvas ${className}`}>
      <Image
        src={src}
        alt={alt}
        sizes={sizes}
        fill
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        className="object-cover object-left-top"
      />
    </div>
  )
}

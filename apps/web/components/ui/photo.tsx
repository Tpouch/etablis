import Image from 'next/image'

export type PhotoProps = {
  src: string
  alt: string
  sizes: string
  /** The LCP image of the page (a hero): preloaded, eager and fetched first. */
  priority?: boolean
  /** Sizes the frame, usually an aspect ratio, so the photo never shifts the layout. */
  className?: string
}

/** A real photo, edge to edge in its frame, sharp corners (Figma 6:109). */
export function Photo({ src, alt, sizes, priority = false, className }: Readonly<PhotoProps>) {
  return (
    <div className={`relative overflow-hidden bg-sunken ${className ?? ''}`}>
      <Image
        src={src}
        alt={alt}
        sizes={sizes}
        fill
        // Next 16 deprecates `priority`; its docs advise these two over `preload`, not with it.
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        className="object-cover"
      />
    </div>
  )
}

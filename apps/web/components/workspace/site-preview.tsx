import { ACCENT_HEX } from '@etabli/shared/accent'
import type { Accent } from '@etabli/shared/enums'
import Image from 'next/image'
import type { CSSProperties } from 'react'

import { Button } from '../ui/button'
import { DemoBanner } from '../ui/demo-banner'
import { HeroName } from '../ui/hero-name'
import { Photo } from '../ui/photo'

export type SitePreviewProps = {
  accent: Accent
  name: string
  shortName: string
  tagline: string
  description: string
  logoUrl: string | null
  heroPhotoUrl: string | null
}

/**
 * The top of the showcase home as the draft would show it on a phone (Figma 26:1338). `inert`: it
 * repeats what the fields say, so neither the keyboard nor a screen reader goes through it.
 */
export function SitePreview({
  accent,
  name,
  shortName,
  tagline,
  description,
  logoUrl,
  heroPhotoUrl,
}: Readonly<SitePreviewProps>) {
  const brand: CSSProperties & { '--brand': string } = { '--brand': ACCENT_HEX[accent] }
  return (
    <div inert style={brand} className="border-10 border-inverse bg-canvas">
      <DemoBanner />
      <div className="flex min-h-16 items-center px-5 py-2.5 text-heading-s break-words">
        {logoUrl === null ? (
          <span className="min-w-0">{name}</span>
        ) : (
          <Image src={logoUrl} alt="" width={160} height={40} className="h-10 w-auto" />
        )}
      </div>
      <div className="relative h-90 overflow-hidden bg-inverse">
        {heroPhotoUrl !== null && (
          <Photo src={heroPhotoUrl} alt="" sizes="400px" className="size-full" />
        )}
        <HeroName text={shortName} decorative />
      </div>
      <div className="flex flex-col gap-4 px-5 py-6 break-words">
        <p className="text-heading-l">{tagline}</p>
        <p className="text-body-m text-text-secondary">{description}</p>
        <Button variant="brand">Demander un devis</Button>
      </div>
    </div>
  )
}

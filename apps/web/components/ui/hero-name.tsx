import type { CSSProperties } from 'react'

type HeroNameStyle = CSSProperties & { '--chars': number }

/** On arrival, the name comes up from behind the photo's edge. */
const RISE = 'transition-[translate] duration-700 ease-out starting:translate-y-[110%]'

export type HeroNameProps = {
  text: string
  /**
   * Hides the name from assistive technology, when the page's h1 already gives it, and keeps it
   * still: it is then a preview, not an arrival on the site.
   */
  decorative?: boolean
}

/**
 * The business short name in giant type over the hero photo (redesign doc §5.4). Place it inside
 * the photo frame, which must be `relative`.
 *
 * Fit to width without JavaScript: the wrapper is a size container, and the name's font size is
 * its width divided by the number of characters times an average glyph width (0.56 em in
 * Bricolage Grotesque ExtraBold, with some slack), capped at 300 px. The name sits 0.16 em below
 * the frame and the wrapper clips only at the bottom, so the photo edge bites the letters.
 *
 * The scrim is sized in em, so it follows the letters whatever the name's length. It reaches 55 %
 * graphite at its middle, 1 em above the line's foot, and the tops of the letters sit lower, about
 * 0.6 em above the frame's edge. On a white photo, 55 % graphite gives #7F7F7F under the letters:
 * 3.76:1 against text-inverse, above the 3:1 that large text needs.
 */
export function HeroName({ text, decorative = false }: Readonly<HeroNameProps>) {
  const style: HeroNameStyle = { '--chars': text.length }
  return (
    <div className="@container pointer-events-none absolute inset-x-0 bottom-0 [clip-path:inset(-100%_-100%_0_-100%)]">
      <p
        aria-hidden={decorative ? true : undefined}
        style={style}
        className={`${decorative ? '' : RISE} relative translate-y-[0.16em] px-[0.04em] font-display leading-none font-extrabold tracking-[-0.055em] whitespace-nowrap text-text-inverse [font-size:min(18.75rem,calc(100cqi/(var(--chars)*0.56)))] before:absolute before:inset-x-0 before:bottom-0 before:-z-10 before:h-[2em] before:bg-linear-to-b before:from-transparent before:via-inverse/55 before:to-inverse/70`}
      >
        {text}
      </p>
    </div>
  )
}

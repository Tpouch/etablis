// @vitest-environment node
// axe runs in jsdom, which computes no colours: contrast between tokens is checked here instead.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('globals.css', import.meta.url), 'utf8')

function token(name: string): string {
  const value = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(css)?.[1]
  if (value === undefined) throw new Error(`--color-${name} is not a hex colour`)
  return value
}

/** WCAG 2.2 relative luminance. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('design tokens', () => {
  // WCAG 1.4.11: the edge of a form control needs 3:1 against the colours it touches.
  it.each(['elevated', 'surface', 'canvas'])('control borders reach 3:1 on %s', (surface) => {
    expect(contrast(token('border-control'), token(surface))).toBeGreaterThanOrEqual(3)
  })

  it.each(['text', 'text-secondary', 'text-tertiary', 'error'])(
    '%s text reaches 4.5:1 on elevated and canvas',
    (text) => {
      expect(contrast(token(text), token('elevated'))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(token(text), token('canvas'))).toBeGreaterThanOrEqual(4.5)
    },
  )
})

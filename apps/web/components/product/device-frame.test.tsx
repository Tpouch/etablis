import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { DeviceFrame } from './device-frame'

const SCREEN = { src: '/_next/static/media/ecran.webp', width: 876, height: 600 }

describe('DeviceFrame', () => {
  it('shows a described screen in a sized frame, loaded lazily', () => {
    render(
      <DeviceFrame src={SCREEN} alt="Une demande de devis" sizes="50vw" className="aspect-video" />,
    )

    const screenshot = screen.getByRole('img', { name: 'Une demande de devis' })
    expect(screenshot.getAttribute('loading')).toBe('lazy')
    expect(screenshot.parentElement?.className).toContain('aspect-video')
  })

  it('fetches a screen above the fold first', () => {
    render(
      <DeviceFrame
        src={SCREEN}
        alt="Le tableau de bord"
        sizes="100vw"
        priority
        className="aspect-video"
      />,
    )

    const screenshot = screen.getByRole('img', { name: 'Le tableau de bord' })
    expect(screenshot.getAttribute('loading')).toBe('eager')
    expect(screenshot.getAttribute('fetchpriority')).toBe('high')
  })
})

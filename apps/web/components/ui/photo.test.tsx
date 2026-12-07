import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { Photo } from './photo'

describe('Photo', () => {
  it('renders a responsive, lazy image that fills its frame', async () => {
    const { container } = render(
      <Photo
        src="/api/public/files/orgs/1/escalier.webp"
        alt="Escalier en frêne"
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="aspect-[4/3]"
      />,
    )

    const image = screen.getByRole('img', { name: 'Escalier en frêne' })
    expect(image.getAttribute('sizes')).toBe('(min-width: 1024px) 50vw, 100vw')
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.className).toContain('object-cover')
    expect(image.parentElement?.className).toContain('aspect-[4/3]')
    expect((await axe(container)).violations).toEqual([])
  })

  it('loads a priority image eagerly and first', () => {
    render(
      <Photo src="/api/public/files/orgs/1/atelier.webp" alt="Atelier" sizes="100vw" priority />,
    )

    const image = screen.getByRole('img', { name: 'Atelier' })
    expect(image.getAttribute('loading')).toBe('eager')
    expect(image.getAttribute('fetchpriority')).toBe('high')
  })
})

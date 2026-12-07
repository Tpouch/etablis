import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { beforeAfterPair, coverPhoto, ProjectCard } from './project-card'

const [escalier, cuisine] = siteViewFixture.projects
if (escalier === undefined || cuisine === undefined) throw new Error('fixture changed')

describe('ProjectCard', () => {
  it('shows the photo, category and year, title and town', async () => {
    const { container } = render(
      <ProjectCard project={cuisine} sizes="100vw" photoClassName="aspect-[4/3]" />,
    )

    expect(screen.getByRole('img', { name: 'Cuisine en chêne massif' })).toBeTruthy()
    expect(screen.getByText('Cuisines, 2025')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Cuisine en chêne massif')
    expect(screen.getByText('Annecy')).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('takes the heading level of its page', () => {
    render(<ProjectCard project={cuisine} sizes="100vw" photoClassName="" heading="h2" />)

    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy()
  })

  it('has no photo frame when the project has no photo', () => {
    render(<ProjectCard project={{ ...cuisine, photos: [] }} sizes="100vw" photoClassName="h-40" />)

    expect(screen.queryByRole('img')).toBeNull()
  })
})

describe('coverPhoto', () => {
  it('prefers the after shot of a pair', () => {
    expect(coverPhoto(escalier)).toBe(escalier.photos[1]?.url)
  })

  it('takes the first photo otherwise, and null without photos', () => {
    expect(coverPhoto(cuisine)).toBe(cuisine.photos[0]?.url)
    expect(coverPhoto({ ...cuisine, photos: [] })).toBeNull()
  })
})

describe('beforeAfterPair', () => {
  it('finds the before and after shots', () => {
    expect(beforeAfterPair(escalier)).toEqual({
      before: escalier.photos[0]?.url,
      after: escalier.photos[1]?.url,
    })
  })

  it('is null without a full pair', () => {
    expect(beforeAfterPair(cuisine)).toBeNull()
    expect(beforeAfterPair({ ...escalier, photos: escalier.photos.slice(0, 1) })).toBeNull()
  })
})

import { MAX_QUOTE_PHOTOS } from '@etabli/shared/quote-request'
import { MAX_SERVICE_BULLETS, MAX_SERVICES } from '@etabli/shared/site'
import { describe, expect, it } from 'vitest'
import lambert from './lambert.json' with { type: 'json' }
import morel from './morel.json' with { type: 'json' }
import { templateBusinessSchema } from './template'

type Content = typeof lambert

/** Lambert's content with one change, as a broken JSON file would hold it. */
function lambertWith(change: (content: Content) => void): unknown {
  const content = structuredClone(lambert)
  change(content)
  return content
}

function first<T>(list: T[]): T {
  const [item] = list
  if (item === undefined) throw new Error('Empty list')
  return item
}

function times<T>(count: number, item: T): T[] {
  return Array.from({ length: count }, () => item)
}

function errorPaths(content: unknown): string[] {
  const issues = templateBusinessSchema.safeParse(content).error?.issues ?? []
  return issues.map((issue) => issue.path.join('.'))
}

describe('templateBusinessSchema', () => {
  it('accepts the seeded businesses', () => {
    expect(errorPaths(lambert)).toEqual([])
    expect(errorPaths(morel)).toEqual([])
  })

  it('refuses a slug that is not one of the shared template slugs', () => {
    expect(errorPaths(lambertWith((c) => (c.slug = 'autre-entreprise')))).toEqual(['slug'])
  })

  it('refuses contact details the site form would refuse', () => {
    expect(errorPaths(lambertWith((c) => (c.settings.phone = '12')))).toEqual(['settings.phone'])
    expect(errorPaths(lambertWith((c) => (c.settings.email = 'contact')))).toEqual([
      'settings.email',
    ])
    expect(errorPaths(lambertWith((c) => (first(c.requests).email = 'a@')))).toEqual([
      'requests.0.email',
    ])
  })

  it('refuses text over the limits of the shared contracts', () => {
    expect(errorPaths(lambertWith((c) => (c.shortName = 'Menuiserie Lambert')))).toEqual([
      'shortName',
    ])
    expect(errorPaths(lambertWith((c) => (c.settings.tagline = 'x'.repeat(121))))).toEqual([
      'settings.tagline',
    ])
    expect(errorPaths(lambertWith((c) => (first(c.projects).year = 1800)))).toEqual([
      'projects.0.year',
    ])
    expect(errorPaths(lambertWith((c) => (first(c.requests).description = 'Trop court.')))).toEqual(
      ['requests.0.description'],
    )
  })

  it('refuses lists over the shared maximums', () => {
    const service = first(lambert.services)
    expect(errorPaths(lambertWith((c) => (c.services = times(MAX_SERVICES + 1, service))))).toEqual(
      ['services'],
    )
    expect(
      errorPaths(
        lambertWith((c) => (first(c.services).bullets = times(MAX_SERVICE_BULLETS + 1, 'Point'))),
      ),
    ).toEqual(['services.0.bullets'])
    expect(
      errorPaths(
        lambertWith((c) => (first(c.requests).photos = times(MAX_QUOTE_PHOTOS + 1, 'ilot.jpg'))),
      ),
    ).toEqual(['requests.0.photos'])
  })

  it('only takes photo file names from the photos folder', () => {
    expect(errorPaths(lambertWith((c) => (c.settings.heroPhoto = '../../.env')))).toEqual([
      'settings.heroPhoto',
    ])
    expect(errorPaths(lambertWith((c) => (first(c.services).photo = 'logo.svg')))).toEqual([
      'services.0.photo',
    ])
  })
})

import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { communesSentence, ServiceArea, serviceRadiusKm } from './service-area'

const area = siteViewFixture.settings.serviceArea

function communesUnder(heading: string): string[] {
  const section = screen.getByRole('region', { name: heading })
  return within(section)
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

describe('ServiceArea', () => {
  it('groups the communes under their distance band', async () => {
    const { container } = render(<ServiceArea area={area} />)

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Moins de 15 km',
      'De 15 à 30 km',
    ])
    expect(communesUnder('Moins de 15 km')).toEqual([
      'Annecy',
      'Annecy-le-Vieux',
      'Seynod',
      'Sevrier',
    ])
    expect(communesUnder('De 15 à 30 km')).toEqual(['Talloires', 'Thônes', 'Faverges'])
    expect((await axe(container)).violations).toEqual([])
  })

  it('leaves out a band without communes', () => {
    render(<ServiceArea area={{ communes: [{ name: 'Annecy', band: 'lt15' }] }} />)

    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Moins de 15 km'])
  })
})

describe('serviceRadiusKm', () => {
  it('is the outer edge of the farthest band', () => {
    expect(serviceRadiusKm(area)).toBe(30)
    expect(serviceRadiusKm({ communes: [{ name: 'Annecy', band: 'lt15' }] })).toBe(15)
    expect(serviceRadiusKm({ communes: [] })).toBeNull()
  })
})

describe('communesSentence', () => {
  it('names the first communes, then the neighbouring ones', () => {
    expect(communesSentence(area, 3)).toBe(
      'Annecy, Annecy-le-Vieux, Seynod et dans les communes voisines',
    )
  })
})

import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { quoteHref, ServiceList, ServiceSummary } from './service-list'

const { services } = siteViewFixture

describe('ServiceSummary', () => {
  it('lists every service, in order, linking to its section', async () => {
    const { container } = render(<ServiceSummary services={services} />)

    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/services#svc-cuisines',
      '/services#svc-escaliers',
      '/services#svc-dressings',
    ])
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Cuisines',
      'Escaliers',
      'Dressings et placards',
    ])
    expect((await axe(container)).violations).toEqual([])
  })
})

describe('ServiceList', () => {
  it('details each service with its bullets and its own quote link', async () => {
    const { container } = render(<ServiceList services={services} />)

    const cuisines = screen.getByRole('article', { name: 'Cuisines' })
    expect(cuisines.id).toBe('svc-cuisines')
    expect(
      within(cuisines)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Relevé et plans en 3D', 'Fabrication en atelier', 'Pose et raccords'])
    const quote = within(cuisines).getByRole('link', {
      name: 'Demander un devis pour ce projet, Cuisines',
    })
    expect(quote.getAttribute('href')).toBe('/devis?prestation=svc-cuisines')
    expect(cuisines.querySelector('img')).not.toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })

  it('leaves the photo out of a service that has none', () => {
    render(<ServiceList services={services} />)

    const dressings = screen.getByRole('article', { name: 'Dressings et placards' })
    expect(dressings.querySelector('img')).toBeNull()
  })
})

describe('ServiceList, with repeated bullets', () => {
  it('keeps every bullet, even twice the same', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const [first] = services
    if (first === undefined) throw new Error('fixture without services')
    render(<ServiceList services={[{ ...first, bullets: ['Sur mesure', 'Sur mesure'] }]} />)

    const article = screen.getByRole('article', { name: first.title })
    expect(within(article).getAllByText('Sur mesure')).toHaveLength(2)
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })
})

describe('quoteHref', () => {
  it('encodes the service id', () => {
    expect(quoteHref({ id: 'a b' })).toBe('/devis?prestation=a%20b')
  })
})

import { siteViewFixture } from '@etabli/shared/fixtures'
import { render, screen } from '@testing-library/react'
import { notFound } from 'next/navigation'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getSite } from '../../../lib/site'
import ShowcaseLayout, { generateMetadata } from './layout'

vi.mock('../../../lib/site', () => ({ getSite: vi.fn() }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/services',
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

const params = (slug: string) => Promise.resolve({ slug })

async function renderLayout() {
  render(
    await ShowcaseLayout({
      params: params('menuiserie-lambert'),
      children: <p>contenu de la page</p>,
    }),
  )
}

describe('ShowcaseLayout', () => {
  afterEach(() => {
    vi.mocked(getSite).mockReset()
  })

  it('frames the page with the demo banner, header and footer', async () => {
    vi.mocked(getSite).mockResolvedValue(siteViewFixture)
    await renderLayout()

    expect(getSite).toHaveBeenCalledWith('menuiserie-lambert')
    expect(screen.getByText('Site de démonstration, entreprise fictive')).toBeTruthy()
    expect(screen.getByRole('main').textContent).toBe('contenu de la page')
    expect(screen.getByRole('contentinfo').textContent).toContain('04 65 71 12 34')
    const current = screen.getByRole('link', { current: 'page' })
    expect(current.textContent).toBe('Services')
  })

  it('opens on the skip link, before the demo banner', async () => {
    vi.mocked(getSite).mockResolvedValue(siteViewFixture)
    await renderLayout()

    const [first] = screen.getAllByRole('link')
    expect(first?.textContent).toBe('Aller au contenu')
    expect(first?.getAttribute('href')).toBe('#contenu')
    expect(screen.getAllByRole('link', { name: 'Aller au contenu' })).toHaveLength(1)
  })

  it('sets the business accent as the brand colour', async () => {
    vi.mocked(getSite).mockResolvedValue({
      ...siteViewFixture,
      settings: { ...siteViewFixture.settings, accent: 'sapin' },
    })
    await renderLayout()

    const frame = screen.getByRole('main').parentElement
    expect(frame?.style.getPropertyValue('--brand')).toBe('#1F6B4A')
  })

  it('answers 404 for an unknown site', async () => {
    vi.mocked(getSite).mockResolvedValue(null)

    await expect(renderLayout()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(notFound).toHaveBeenCalled()
  })

  it('titles the pages after the business and keeps them out of search engines', async () => {
    vi.mocked(getSite).mockResolvedValue(siteViewFixture)

    const metadata = await generateMetadata({
      params: params('menuiserie-lambert'),
      children: null,
    })

    expect(metadata.title).toEqual({
      default: 'Menuiserie Lambert',
      template: '%s | Menuiserie Lambert',
    })
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('keeps an unknown site out of search engines too', async () => {
    vi.mocked(getSite).mockResolvedValue(null)

    const metadata = await generateMetadata({ params: params('nope'), children: null })

    expect(metadata).toEqual({ robots: { index: false, follow: false } })
  })
})

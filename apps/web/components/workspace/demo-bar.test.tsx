import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { openPage } from '../../lib/open-page'
import { DemoBar } from './demo-bar'

const navigation = vi.hoisted(() => ({ pathname: '/app' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))
vi.mock('../../lib/open-page', () => ({ openPage: vi.fn() }))

const HOUR_MS = 60 * 60 * 1000
const showcase = (id: string, shortName: string) => ({
  id,
  slug: `${id}--abc234`,
  name: shortName,
  shortName,
  showcaseUrl: `https://${id}--abc234.etabli.devgoblin.fr`,
})
const running = () => ({
  key: 'abc234',
  expiresAt: new Date(Date.now() + 71 * HOUR_MS).toISOString(),
  organizations: [showcase('lambert', 'Lambert'), showcase('morel', 'Morel')],
  credentials: { email: 'julien.abc234@lambert.example' },
})

const session = vi.fn<() => Promise<Response>>()
const end = vi.fn<() => Promise<Response>>()
const sendBeacon = vi.fn()
const refused = (status: number) => Promise.resolve(Response.json({ error: 'refused' }, { status }))

const bar = () => screen.queryByRole('region', { name: 'Votre démo' })
const endButton = () => screen.getByRole('button', { name: 'Terminer la démo' })
const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Tout effacer' }))
async function clickEnd() {
  await userEvent.click(endButton())
  await confirm()
}
const sessionReads = (count: number) =>
  waitFor(() => {
    expect(session).toHaveBeenCalledTimes(count)
  })

beforeEach(() => {
  navigation.pathname = '/app'
  session.mockImplementation(() => Promise.resolve(Response.json(running())))
  end.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })))
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    const route = `${init.method ?? ''} ${path}`
    if (route === 'GET /api/demo/session') return session()
    if (route === 'POST /api/demo/end') return end()
    throw new Error(`Unexpected request: ${route}`)
  })
  Object.defineProperty(navigator, 'sendBeacon', { value: sendBeacon, configurable: true })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('DemoBar', () => {
  it('tells when the demo goes, its login and its two sites', async () => {
    const { container } = render(<DemoBar />)

    expect(await screen.findByText('Supprimée dans 2 j 23 h')).toBeTruthy()
    expect(screen.getByText('julien.abc234@lambert.example')).toBeTruthy()
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      'https://lambert--abc234.etabli.devgoblin.fr',
      'https://morel--abc234.etabli.devgoblin.fr',
      '/app/boite-mail',
    ])
    expect((await axe(container)).violations).toEqual([])
  })

  it.each([404, 401])('shows nothing when the session answers %i', async (status) => {
    session.mockImplementation(() => refused(status))
    render(<DemoBar />)

    await waitFor(() => {
      expect(bar()).toBeNull()
    })
  })

  it('stays when the API does not answer', async () => {
    session.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<DemoBar />)

    await sessionReads(1)
    expect(bar()).toBeTruthy()
  })

  it('tells the API that the visitor is there on each page, and on the way back', async () => {
    const { rerender } = render(<DemoBar />)
    await sessionReads(1)

    navigation.pathname = '/app/demandes'
    rerender(<DemoBar />)
    await sessionReads(2)

    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: false }))
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }))
    await sessionReads(3)
  })

  it('tells the API that the visitor is still there when they come back to the tab', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    render(<DemoBar />)
    await sessionReads(1)

    visibility.mockReturnValue('hidden')
    fireEvent(document, new Event('visibilitychange'))
    visibility.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))

    await sessionReads(2)
    visibility.mockRestore()
  })

  it('tells the API when the page closes', async () => {
    const { unmount } = render(<DemoBar />)
    await sessionReads(1)

    fireEvent(window, new PageTransitionEvent('pagehide'))
    expect(sendBeacon).toHaveBeenCalledWith('/api/demo/leave')

    unmount()
    fireEvent(window, new PageTransitionEvent('pagehide'))
    expect(sendBeacon).toHaveBeenCalledTimes(1)
  })

  it('asks before it ends the demo, with the focus on the way back', async () => {
    const { container } = render(<DemoBar />)
    await sessionReads(1)

    await userEvent.click(endButton())

    expect(screen.getByRole('group', { name: /^Terminer la démo/ }).textContent).toContain(
      'seront effacés',
    )
    expect(document.activeElement?.textContent).toBe('Continuer la démo')
    expect(end).not.toHaveBeenCalled()
    expect((await axe(container)).violations).toEqual([])
  })

  it('keeps the demo when the visitor changes their mind', async () => {
    render(<DemoBar />)
    await userEvent.click(endButton())

    await userEvent.click(screen.getByRole('button', { name: 'Continuer la démo' }))

    expect(screen.queryByRole('button', { name: 'Tout effacer' })).toBeNull()
    expect(document.activeElement).toBe(endButton())
    expect(end).not.toHaveBeenCalled()
  })

  it.each([
    ['ends the demo', () => Promise.resolve(new Response(null, { status: 204 }))],
    ['follows a demo already ended', () => refused(404)],
    ['follows a session already gone', () => refused(401)],
  ])('%s and leaves the workspace', async (_case, answer) => {
    end.mockImplementation(answer)
    render(<DemoBar />)

    await clickEnd()

    expect(end).toHaveBeenCalledTimes(1)
    expect(openPage).toHaveBeenCalledWith('/demo/terminee')
  })

  it('says when the demo could not be ended, and lets the visitor retry', async () => {
    end.mockImplementationOnce(() => refused(500))
    render(<DemoBar />)

    await clickEnd()
    expect((await screen.findByRole('alert')).textContent).toContain("n'a pas pu être terminée")
    expect(openPage).not.toHaveBeenCalled()

    await confirm()
    expect(openPage).toHaveBeenCalledWith('/demo/terminee')
  })
})

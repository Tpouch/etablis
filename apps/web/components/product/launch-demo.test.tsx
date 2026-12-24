import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { LaunchDemo } from './launch-demo'

const CREATED = {
  key: 'abc234',
  expiresAt: '2026-12-24T09:00:00.000Z',
  redirectTo: '/app',
  credentials: { email: 'julien.abc234@lambert.example', password: 'generated' },
}
const RUNNING = {
  key: 'abc234',
  expiresAt: '2026-12-24T09:00:00.000Z',
  organizations: [],
  credentials: { email: 'julien.abc234@lambert.example' },
}

type Answer = () => Promise<Response>
const json =
  (body: unknown, status: number): Answer =>
  () =>
    Promise.resolve(Response.json(body, { status }))

const session = vi.fn<Answer>()
const create = vi.fn<Answer>()

/** Holds the creation until the returned function lets it answer. */
function holdCreation(): () => void {
  let answer: () => void = () => undefined
  create.mockReturnValueOnce(
    new Promise((resolve) => {
      answer = () => {
        resolve(Response.json(CREATED, { status: 201 }))
      }
    }),
  )
  return () => {
    answer()
  }
}

const launchButton = () => screen.getByRole<HTMLButtonElement>('button')

describe('LaunchDemo', () => {
  beforeEach(() => {
    session.mockImplementation(json({ error: 'unauthenticated' }, 401))
    create.mockImplementation(json(CREATED, 201))
    vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
      const route = `${init.method ?? ''} ${path}`
      if (route === 'GET /api/demo/session') return session()
      if (route === 'POST /api/demo/instances') return create()
      throw new Error(`Unexpected request: ${route}`)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetAllMocks()
  })

  it('asks the API nothing until it is clicked', () => {
    render(<LaunchDemo />)

    expect(session).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })

  it('starts a demo, then shows its credentials and the way in', async () => {
    const { container } = render(<LaunchDemo />)
    expect((await axe(container)).violations).toEqual([])

    await userEvent.click(screen.getByRole('button', { name: 'Lancer la démo' }))

    const panel = await screen.findByRole('region', { name: 'Votre démo est prête' })
    expect(document.activeElement).toBe(panel)
    expect(panel.textContent).toContain(CREATED.credentials.email)
    expect(panel.textContent).toContain(CREATED.credentials.password)
    expect(
      screen.getByRole('link', { name: "Ouvrir l'espace pro, nouvel onglet" }).getAttribute('href'),
    ).toBe('/app')
    expect(screen.queryByRole('button')).toBeNull()
    expect(create).toHaveBeenCalledTimes(1)
    expect((await axe(container)).violations).toEqual([])
  })

  it('opens the workspace with a full page load, so that its own CSP applies', async () => {
    render(<LaunchDemo />)
    await userEvent.click(launchButton())
    // A `next/link` prevents the default action, and stays in the document of the product page.
    const link = await screen.findByRole('link', { name: "Ouvrir l'espace pro, nouvel onglet" })

    expect(fireEvent.click(link)).toBe(true)
  })

  it('keeps the credentials out of the URL and of the browser storage', async () => {
    render(<LaunchDemo />)
    await userEvent.click(launchButton())
    await screen.findByRole('region')

    expect(location.href).not.toContain(CREATED.credentials.password)
    expect(localStorage).toHaveLength(0)
    expect(sessionStorage).toHaveLength(0)
  })

  it('starts a single demo on a double click, and says that it is being prepared', async () => {
    const answer = holdCreation()
    render(<LaunchDemo />)

    // In one `act`, so the second click lands before React renders the disabled button.
    act(() => {
      launchButton().click()
      launchButton().click()
    })

    expect(launchButton().textContent).toBe('Préparation de votre démo…')
    expect(launchButton().disabled).toBe(true)
    await vi.waitFor(() => {
      expect(create).toHaveBeenCalled()
    })
    answer()
    await screen.findByRole('region')
    expect(session).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('lets a second button join the launch of one that has left the page', async () => {
    const answer = holdCreation()
    const first = render(<LaunchDemo />)
    fireEvent.click(launchButton())
    await vi.waitFor(() => {
      expect(create).toHaveBeenCalled()
    })
    first.unmount()

    render(<LaunchDemo />)
    fireEvent.click(launchButton())
    answer()

    expect((await screen.findByRole('region')).textContent).toContain(CREATED.credentials.password)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('leaves the visitor where they went when the launch outlives the button', async () => {
    const answer = holdCreation()
    const before = location.href
    const { unmount } = render(<LaunchDemo />)
    fireEvent.click(launchButton())
    await vi.waitFor(() => {
      expect(create).toHaveBeenCalled()
    })
    unmount()
    answer()
    await act(() => new Promise((resolve) => setTimeout(resolve)))

    expect(location.href).toBe(before)
    expect(document.body.textContent).not.toContain(CREATED.credentials.password)
  })

  describe('when a demo is already running', () => {
    beforeEach(() => {
      session.mockImplementation(json(RUNNING, 200))
    })

    it('offers to resume it, and starts nothing', async () => {
      const { container } = render(<LaunchDemo />)
      await userEvent.click(launchButton())

      const panel = await screen.findByRole('region', { name: 'Une démo est déjà en cours' })
      expect(document.activeElement).toBe(panel)
      expect(panel.textContent).toContain('efface la démo en cours')
      expect(
        screen.getByRole('link', { name: 'Reprendre ma démo, nouvel onglet' }).getAttribute('href'),
      ).toBe('/app')
      expect(create).not.toHaveBeenCalled()
      expect((await axe(container)).violations).toEqual([])
    })

    it('starts over only when asked to', async () => {
      render(<LaunchDemo />)
      await userEvent.click(launchButton())
      await userEvent.click(await screen.findByRole('button', { name: 'Repartir de zéro' }))

      await screen.findByRole('region', { name: 'Votre démo est prête' })
      expect(create).toHaveBeenCalledTimes(1)
    })
  })

  it('starts a demo for a signed-in visitor who has none', async () => {
    session.mockImplementation(json({ error: 'not_found' }, 404))
    render(<LaunchDemo />)
    await userEvent.click(launchButton())

    await screen.findByRole('region', { name: 'Votre démo est prête' })
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('starts nothing when it cannot tell whether a demo is running', async () => {
    session.mockImplementation(json({ error: 'internal_error' }, 500))
    render(<LaunchDemo />)
    await userEvent.click(launchButton())

    await screen.findByRole('alert')
    expect(create).not.toHaveBeenCalled()
  })

  it('is ready again when the browser restores the page from its cache', async () => {
    const answer = holdCreation()
    render(<LaunchDemo />)
    fireEvent.click(launchButton())
    await vi.waitFor(() => {
      expect(create).toHaveBeenCalled()
    })

    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: false }))
    expect(launchButton().disabled).toBe(true)
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }))
    expect(launchButton().disabled).toBe(false)

    // The launch goes on if the browser kept it: a click joins it.
    fireEvent.click(launchButton())
    answer()
    await screen.findByRole('region')
    expect(create).toHaveBeenCalledTimes(1)
  })

  it.each([
    {
      case: 'the hourly limit is reached',
      answer: json({ error: 'too_many_requests' }, 429),
      message: 'Trop de démos lancées depuis votre connexion. Réessayez dans une heure.',
    },
    {
      case: 'too many demos are running, in the words of the API',
      answer: json({ error: 'demo_capacity', message: 'Trop de démos sont en cours.' }, 503),
      message: 'Trop de démos sont en cours.',
    },
    {
      case: 'the API fails, without its internal message',
      answer: json({ error: 'internal_error', message: 'Boom' }, 500),
      message:
        "La démo n'a pas pu démarrer : le problème vient de notre côté. Réessayez plus tard.",
    },
    {
      case: 'the API answers something else than a demo',
      answer: json({}, 201),
      message:
        "La démo n'a pas pu démarrer : le problème vient de notre côté. Réessayez plus tard.",
    },
    {
      case: 'the network fails',
      answer: () => Promise.reject(new TypeError('Failed to fetch')),
      message: "La démo n'a pas pu démarrer. Vérifiez votre connexion, puis réessayez.",
    },
  ])('explains when $case, and lets the visitor retry', async ({ answer, message }) => {
    create.mockImplementationOnce(answer)
    render(<LaunchDemo />)

    fireEvent.click(launchButton())

    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(launchButton().textContent).toBe('Lancer la démo')

    await userEvent.click(launchButton())
    await screen.findByRole('region', { name: 'Votre démo est prête' })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

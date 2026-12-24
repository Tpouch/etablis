import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { authClient } from '../../lib/auth-client'
import { openPage } from '../../lib/open-page'
import { AppBar } from './app-bar'
import { Sidebar } from './sidebar'
import { TabBar } from './tab-bar'

const navigation = vi.hoisted(() => ({ pathname: '/app' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))
vi.mock('../../lib/open-page', () => ({ openPage: vi.fn() }))
vi.mock('../../lib/auth-client', () => ({
  authClient: { signOut: vi.fn(), organization: { setActive: vi.fn() } },
}))

const setActive = vi.mocked(authClient.organization.setActive)
const signOut = vi.mocked(authClient.signOut)
const succeeded = { data: null, error: null } as never
const refused = { data: null, error: { status: 500, statusText: '' } } as never
const failures: [string, () => Promise<never>][] = [
  ['refused', () => Promise.resolve(refused)],
  ['no network', () => Promise.reject(new TypeError('Failed to fetch'))],
]

const lambert = {
  id: 'org-lambert',
  name: 'Menuiserie Lambert',
  slug: 'menuiserie-lambert',
  trade: 'Menuisier',
  city: 'Annecy',
  demoInstanceId: null,
}
const morel = { ...lambert, id: 'org-morel', name: 'Morel Paysage', slug: 'morel-paysage' }
const shell = {
  user: { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' },
  active: lambert,
  organizations: [lambert, morel],
  unreadCount: 2,
}
const demo = { ...lambert, demoInstanceId: 'demo-1' }

const links = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'))

beforeEach(() => {
  navigation.pathname = '/app'
  vi.stubEnv('PUBLIC_ORIGIN', 'https://etabli.devgoblin.fr')
  vi.stubEnv('ROOT_DOMAIN', 'etabli.devgoblin.fr')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('Sidebar', () => {
  it('links to the pages and to the showcase site', async () => {
    const { container } = render(<Sidebar {...shell} />)

    expect(links()).toEqual([
      '/app',
      '/app',
      '/app/demandes',
      '/app/mon-site',
      '/app/realisations',
      'https://menuiserie-lambert.etabli.devgoblin.fr',
    ])
    expect(screen.getByRole('link', { name: 'Demandes, 2 non lues' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voir mon site, nouvel onglet' })).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('marks the inbox as current on a request too, and only the inbox', () => {
    navigation.pathname = '/app/demandes/req-0142'
    render(<Sidebar {...shell} />)

    const current = screen.getAllByRole('link', { current: 'page' })
    expect(current.map((link) => link.getAttribute('href'))).toEqual(['/app/demandes'])
  })

  it('shows no count once every request is read', () => {
    render(<Sidebar {...shell} unreadCount={0} />)

    expect(screen.getByRole('link', { name: 'Demandes' })).toBeTruthy()
  })

  it('names the switcher after the text it shows, for voice control', () => {
    render(<Sidebar {...shell} />)

    const switcher = screen.getByRole('button', { name: /changer d'entreprise/ })
    expect(switcher.hasAttribute('aria-label')).toBe(false)
    expect(switcher.textContent).toContain('Menuiserie Lambert')
  })

  it('switches business, then loads the dashboard afresh', async () => {
    setActive.mockResolvedValue(succeeded)
    render(<Sidebar {...shell} />)

    await userEvent.click(screen.getByRole('button', { name: /changer d'entreprise/ }))
    await userEvent.click(screen.getByRole('button', { name: /Morel Paysage/ }))

    expect(setActive).toHaveBeenCalledWith({ organizationId: 'org-morel' })
    expect(openPage).toHaveBeenCalledWith('/app')
  })

  it.each(failures)(
    'stays on the page and says so when the switch fails: %s',
    async (_cause, answer) => {
      setActive.mockImplementation(answer)
      render(<Sidebar {...shell} />)

      await userEvent.click(screen.getByRole('button', { name: /changer d'entreprise/ }))
      await userEvent.click(screen.getByRole('button', { name: /Morel Paysage/ }))

      expect(screen.getByRole('alert').textContent).toContain("Impossible d'ouvrir")
      expect(openPage).not.toHaveBeenCalled()
    },
  )

  it('has nothing to switch to with a single business', () => {
    render(<Sidebar {...shell} organizations={[lambert]} />)

    expect(screen.queryByRole('button', { name: /changer d'entreprise/ })).toBeNull()
    expect(screen.getByText('Menuiserie Lambert')).toBeTruthy()
  })

  it('signs out', async () => {
    signOut.mockResolvedValue(succeeded)
    render(<Sidebar {...shell} />)

    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))

    expect(openPage).toHaveBeenCalledWith('/app/connexion')
  })

  it.each(failures)('says when signing out failed: %s', async (_cause, answer) => {
    signOut.mockImplementation(answer)
    render(<Sidebar {...shell} />)

    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))

    expect(screen.getByRole('alert').textContent).toContain('déconnexion a échoué')
    expect(openPage).not.toHaveBeenCalled()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Se déconnecter' }).disabled).toBe(
      false,
    )
  })

  it('adds the mailbox in a demo, and no way to sign out of it', () => {
    render(<Sidebar {...shell} active={demo} />)

    expect(links()).toContain('/app/boite-mail')
    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).toBeNull()
  })
})

describe('AppBar', () => {
  it('holds the businesses, the showcase site and the way out', async () => {
    const { container } = render(<AppBar {...shell} />)

    await userEvent.click(screen.getByRole('button', { name: 'Menu ML, Menuiserie Lambert' }))

    expect(screen.getByRole('button', { name: /Morel Paysage/ })).toBeTruthy()
    expect(links()).toEqual(['/app/demandes', 'https://menuiserie-lambert.etabli.devgoblin.fr'])
    expect(screen.getByRole('link', { name: 'Voir mon site, nouvel onglet' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('holds the mailbox in a demo, and no way to sign out of it', async () => {
    render(<AppBar {...shell} active={demo} />)

    await userEvent.click(screen.getByRole('button', { name: 'Menu ML, Menuiserie Lambert' }))

    expect(links()).toContain('/app/boite-mail')
    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).toBeNull()
  })
})

describe('TabBar', () => {
  it('links to the four pages and tells how many requests are unread', async () => {
    const { container } = render(<TabBar unreadCount={1} />)

    const nav = within(screen.getByRole('navigation', { name: 'Espace pro' }))
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Accueil',
      'Demandes, 1 non lue',
      'Mon site',
      'Réalisations',
    ])
    expect(nav.getByRole('link', { current: 'page' }).textContent).toBe('Accueil')
    expect((await axe(container)).violations).toEqual([])
  })
})

import type { DemoMail } from '@etabli/shared/demo'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { sessionFixture } from '../../../../components/workspace/test-site'
import { getWorkspaceSession, workspaceGet } from '../../../../lib/session'
import DemoMailboxPage from './page'

vi.mock('../../../../lib/session', () => ({
  getWorkspaceSession: vi.fn(),
  workspaceGet: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/boite-mail',
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

const customer: DemoMail = {
  id: 'mailtothecustomer01',
  from: { name: 'Menuiserie Lambert', address: 'no-reply@etabli.example' },
  to: [{ name: '', address: 'c•••••@m•••.example' }],
  subject: 'Votre demande a bien été reçue',
  snippet: 'Bonjour C•••••',
  createdAt: '2026-12-07T09:28:00.000Z',
  html: '<h1>Bonjour</h1><script>window.hacked = true</script>',
  text: 'Bonjour',
}
const owner = { ...customer, id: 'mailtotheowner00001', subject: 'Nouvelle demande de devis' }
const mails = [customer, owner]

const demo = {
  ...sessionFixture,
  activeOrganization: { ...sessionFixture.activeOrganization, demoInstanceId: 'demo-1' },
}
const get = vi.mocked(workspaceGet)
const session = vi.mocked(getWorkspaceSession)

const renderPage = async (searchParams: Record<string, string> = {}) =>
  render(
    await DemoMailboxPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
  )
const requested = () => get.mock.calls.map(([path]) => path)

beforeEach(() => {
  session.mockReset().mockResolvedValue(demo)
  get
    .mockReset()
    .mockImplementation((path) =>
      Promise.resolve(
        path === '/api/demo/mails' ? mails : mails.find(({ id }) => path.endsWith(id)),
      ),
    )
})

describe('DemoMailboxPage', () => {
  it('lists the mails and opens the newest one', async () => {
    const { container } = await renderPage()

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { current: true }).textContent).toContain(customer.subject)
    expect(screen.getByRole('article', { name: customer.subject })).toBeTruthy()
    // jsdom cannot run axe inside the sandboxed frame.
    const { violations } = await axe(container, { iframes: false })
    expect(violations).toEqual([])
  })

  it('renders the mail in a fully sandboxed frame, never in the page', async () => {
    const { container } = await renderPage()

    const frame = screen.getByTitle<HTMLIFrameElement>("Contenu de l'email")
    expect(frame.getAttribute('sandbox')).toBe('')
    expect(frame.srcdoc).toBe(customer.html)
    expect(container.querySelector('script')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Bonjour' })).toBeNull()
  })

  it('opens the mail of the URL', async () => {
    await renderPage({ mail: owner.id })

    expect(screen.getByRole('article', { name: owner.subject })).toBeTruthy()
  })

  it('asks the API only for a mail of the list', async () => {
    await renderPage({ mail: '../session' })

    expect(requested()).toEqual(['/api/demo/mails', `/api/demo/mails/${customer.id}`])
  })

  it('explains an empty mailbox', async () => {
    get.mockResolvedValue([])
    await renderPage()

    expect(screen.getByText(/Aucun email pour le moment/)).toBeTruthy()
    expect(screen.queryByTitle("Contenu de l'email")).toBeNull()
  })

  it.each([
    ['outside a demo', () => session.mockResolvedValue(sessionFixture)],
    ['once the demo has ended', () => get.mockResolvedValue(null)],
  ])('does not exist %s', async (_case, arrange) => {
    arrange()

    await expect(renderPage()).rejects.toThrow('NOT_FOUND')
  })
})

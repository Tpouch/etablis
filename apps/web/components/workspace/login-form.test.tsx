import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { authClient } from '../../lib/auth-client'
import { openPage } from '../../lib/open-page'
import { LoginForm } from './login-form'

vi.mock('../../lib/open-page', () => ({ openPage: vi.fn() }))
vi.mock('../../lib/auth-client', () => ({
  authClient: { signIn: { email: vi.fn() }, organization: { list: vi.fn(), setActive: vi.fn() } },
}))

const signIn = vi.mocked(authClient.signIn.email)
const list = vi.mocked(authClient.organization.list)
const setActive = vi.mocked(authClient.organization.setActive)
const ok = (data: unknown) => ({ data, error: null }) as never
const refused = (status: number) => ({ data: null, error: { status, statusText: '' } }) as never

const email = () => screen.getByLabelText<HTMLInputElement>('Adresse email')
const password = () => screen.getByLabelText<HTMLInputElement>('Mot de passe')
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Se connecter' }))

async function fillAndSubmit() {
  await userEvent.type(email(), ' julien@lambert.example ')
  await userEvent.type(password(), 'mot-de-passe')
  await submit()
}

beforeEach(() => {
  vi.resetAllMocks()
  signIn.mockResolvedValue(ok({}))
  list.mockResolvedValue(ok([{ id: 'org-lambert' }, { id: 'org-morel' }]))
  setActive.mockResolvedValue(ok({}))
})

describe('LoginForm', () => {
  it('signs in, opens the first business and loads the workspace', async () => {
    const { container } = render(<LoginForm />)
    expect((await axe(container)).violations).toEqual([])

    await fillAndSubmit()

    await waitFor(() => {
      expect(openPage).toHaveBeenCalledWith('/app')
    })
    expect(signIn).toHaveBeenCalledWith({
      email: 'julien@lambert.example',
      password: 'mot-de-passe',
      rememberMe: true,
    })
    expect(setActive).toHaveBeenCalledWith({ organizationId: 'org-lambert' })
  })

  it('leaves the choice of a business to the workspace when it cannot list them', async () => {
    list.mockResolvedValue(refused(500))
    render(<LoginForm />)

    await fillAndSubmit()

    await waitFor(() => {
      expect(openPage).toHaveBeenCalledWith('/app')
    })
    expect(setActive).not.toHaveBeenCalled()
  })

  it('checks the fields first and moves the focus to the first wrong one', async () => {
    render(<LoginForm />)

    await submit()
    expect(document.activeElement).toBe(email())
    expect(password().getAttribute('aria-invalid')).toBe('true')

    await userEvent.type(email(), 'julien@lambert.example')
    await submit()
    expect(document.activeElement).toBe(password())
    expect(email().getAttribute('aria-invalid')).toBeNull()
    expect(signIn).not.toHaveBeenCalled()
  })

  it.each([
    [401, 'Email ou mot de passe incorrect.'],
    [429, 'Trop de tentatives. Patientez une minute avant de réessayer.'],
    [500, 'Connexion impossible pour le moment. Réessayez dans un instant.'],
  ])('explains a %i answer', async (status, message) => {
    signIn.mockResolvedValue(refused(status))
    render(<LoginForm />)

    await fillAndSubmit()

    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(document.activeElement).toBe(password())
    expect(openPage).not.toHaveBeenCalled()
  })

  it('can be sent again after the network failed', async () => {
    signIn.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<LoginForm />)

    await fillAndSubmit()

    expect((await screen.findByRole('alert')).textContent).toMatch(/Connexion impossible/)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Se connecter' }).disabled).toBe(
      false,
    )
  })

  it('opens the workspace even if the network fails once signed in', async () => {
    list.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<LoginForm />)

    await fillAndSubmit()

    await waitFor(() => {
      expect(openPage).toHaveBeenCalledWith('/app')
    })
  })

  it('never puts the password in the URL, even sent before React takes over', () => {
    const { container } = render(<LoginForm />)

    expect(container.querySelector('form')?.method).toBe('post')
  })
})

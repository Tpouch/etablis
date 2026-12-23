import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { authClient } from '../../lib/auth-client'
import { uploadImage } from '../../lib/upload-image'
import { LogoField, type LogoFieldProps } from './logo-field'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('../../lib/upload-image', () => ({ uploadImage: vi.fn() }))
vi.mock('../../lib/auth-client', () => ({ authClient: { getSession: vi.fn() } }))

const upload = vi.mocked(uploadImage)
const onRemove = vi.fn<LogoFieldProps['onRemove']>()
const logo = new File(['logo'], 'logo.png', { type: 'image/png' })

const activate = (activeOrganizationId: string) =>
  vi
    .mocked(authClient.getSession)
    .mockResolvedValue({ data: { session: { activeOrganizationId } }, error: null })

const renderField = (logoUrl: string | null = null) =>
  render(
    <LogoField
      organizationId="org-lambert"
      organizationName="Menuiserie Lambert"
      logoUrl={logoUrl}
      onRemove={onRemove}
    />,
  )

beforeEach(() => {
  vi.resetAllMocks()
  activate('org-lambert')
  upload.mockResolvedValue(null)
})

describe('LogoField', () => {
  it('sends the logo as soon as it is picked', async () => {
    const { container } = renderField()
    const input = screen.getByLabelText<HTMLInputElement>('Ajouter un logo')
    expect(input.accept).toBe('image/png,image/webp')

    await userEvent.upload(input, logo)

    expect(await screen.findByText('Logo publié sur votre site')).toBeTruthy()
    expect(upload.mock.lastCall?.slice(0, 3)).toEqual(['/api/app/site/logo', 'logo', logo])
    expect(refresh).toHaveBeenCalled()
    expect((await axe(container)).violations).toEqual([])
  })

  it('says why the logo was refused', async () => {
    upload.mockResolvedValue('Trop lourd.')
    renderField()

    await userEvent.upload(screen.getByLabelText('Ajouter un logo'), logo)

    expect((await screen.findByRole('alert')).textContent).toBe('Trop lourd.')
    expect(refresh).not.toHaveBeenCalled()
  })

  it.each([
    ['another business is active', () => activate('org-morel')],
    [
      'it cannot tell',
      () => vi.mocked(authClient.getSession).mockRejectedValue(new TypeError('Failed to fetch')),
    ],
  ])('sends nothing when %s', async (_case, arrange) => {
    arrange()
    renderField()

    await userEvent.upload(screen.getByLabelText('Ajouter un logo'), logo)

    expect((await screen.findByRole('alert')).textContent).toContain('Une autre entreprise')
    expect(upload).not.toHaveBeenCalled()
  })

  it('removes the logo', async () => {
    onRemove.mockResolvedValue({ error: null, data: undefined })
    renderField('/api/public/files/org-lambert/logo.webp')

    expect(screen.getByRole('img', { name: 'Logo de Menuiserie Lambert' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Retirer le logo' }))

    expect(await screen.findByText('Logo retiré de votre site')).toBeTruthy()
  })
})

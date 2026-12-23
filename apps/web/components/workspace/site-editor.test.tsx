import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { toDraft } from '../../lib/site-draft'
import { SiteEditor, type SiteEditorProps } from './site-editor'
import { siteEditFixture } from './test-site'

const save = vi.fn<SiteEditorProps['save']>()
const renderEditor = () =>
  render(<SiteEditor site={siteEditFixture} save={save} logoField={<p>Logo</p>} />)

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const publish = () => userEvent.click(screen.getByRole('button', { name: 'Publier' }))

async function rename(name: string) {
  await userEvent.clear(field("Nom de l'entreprise"))
  if (name !== '') await userEvent.type(field("Nom de l'entreprise"), name)
}

beforeEach(() => {
  save.mockReset()
})

describe('SiteEditor', () => {
  it('publishes the draft, then starts again from what the API holds', async () => {
    const { settings } = siteEditFixture
    const profile = { ...settings.profile, name: 'Atelier Lambert' }
    save.mockResolvedValue({
      error: null,
      data: { ...siteEditFixture, settings: { ...settings, profile, accent: 'brique' } },
    })
    const { container } = renderEditor()
    expect(screen.getByText('Votre site est à jour')).toBeTruthy()

    await rename('Atelier Lambert')
    await userEvent.click(screen.getByRole('radio', { name: 'Brique' }))
    expect(screen.getByText('Modifications non publiées')).toBeTruthy()
    await publish()

    expect(await screen.findByText('Modifications publiées sur votre site')).toBeTruthy()
    expect(save).toHaveBeenCalledWith({ ...toDraft(siteEditFixture), profile, accent: 'brique' })
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull()
    expect((await axe(container)).violations).toEqual([])
  })

  it('previews the draft before it is published', async () => {
    const { container } = renderEditor()

    await rename('Atelier Lambert')
    await userEvent.click(screen.getByRole('radio', { name: 'Sapin' }))

    const preview = container.querySelector<HTMLElement>('[inert]')
    expect(preview?.textContent).toContain('Atelier Lambert')
    expect(preview?.style.getPropertyValue('--brand')).toBe('#1F6B4A')
  })

  it('drops the draft on demand', async () => {
    renderEditor()

    await rename('Autre')
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(field("Nom de l'entreprise").value).toBe('Menuiserie Lambert')
    expect(screen.getByText('Votre site est à jour')).toBeTruthy()
  })

  it('sends nothing invalid, and moves the focus to the first field in error', async () => {
    renderEditor()

    await rename('')
    await publish()

    expect(save).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(field("Nom de l'entreprise"))
    expect(field("Nom de l'entreprise").getAttribute('aria-invalid')).toBe('true')
  })

  it('points at a service in error until the services change places', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une prestation' }))
    await publish()

    const name = field('Nom de la prestation')
    expect(document.activeElement).toBe(name)
    expect(name.getAttribute('aria-invalid')).toBe('true')

    await userEvent.click(screen.getByRole('button', { name: 'Monter Nouvelle prestation' }))
    expect(field('Nom de la prestation').getAttribute('aria-invalid')).toBeNull()
  })

  it('keeps the draft when the API refuses it', async () => {
    save.mockResolvedValue({ error: "L'enregistrement a échoué." })
    renderEditor()

    await rename('Atelier Lambert')
    await publish()

    expect((await screen.findByRole('alert')).textContent).toBe("L'enregistrement a échoué.")
    expect(field("Nom de l'entreprise").value).toBe('Atelier Lambert')
    expect(screen.getByText('Modifications non publiées')).toBeTruthy()
  })
})

import { MAX_SERVICES } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { type ServiceDraft, toDraft } from '../../lib/site-draft'
import { ServicesEditor } from './services-editor'
import { siteEditFixture } from './test-site'

const initial = toDraft(siteEditFixture).services
const onChange = vi.fn<(services: ServiceDraft[]) => void>()
const current = () => onChange.mock.lastCall?.[0] ?? []

function Editor({
  services = initial,
  errors = {},
}: Readonly<{ services?: ServiceDraft[]; errors?: Record<string, string> }>) {
  const [draft, setDraft] = useState(services)
  return (
    <ServicesEditor
      services={draft}
      onChange={(next) => {
        onChange(next)
        setDraft(next)
      }}
      errorAt={(path) => Object.entries(errors).find(([key]) => key.startsWith(path))?.[1]}
    />
  )
}

const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => userEvent.click(button(name))
const titles = () => current().map(({ title }) => title)

beforeEach(() => {
  onChange.mockReset()
})

describe('ServicesEditor', () => {
  it('reorders with buttons, says where the service went and keeps the focus', async () => {
    const { container } = render(<Editor />)

    await click('Descendre Cuisines')

    expect(titles()).toEqual(['Escaliers', 'Cuisines', 'Dressings et placards'])
    expect(screen.getByText('Cuisines, position 2 sur 3')).toBeTruthy()
    expect(document.activeElement).toBe(button('Descendre Cuisines'))
    expect((await axe(container)).violations).toEqual([])

    await click('Monter Cuisines')
    expect(titles()[0]).toBe('Cuisines')
  })

  it('does nothing past the ends of the list', async () => {
    render(<Editor />)

    await click('Monter Cuisines')
    await click('Descendre Dressings et placards')

    expect(onChange).not.toHaveBeenCalled()
  })

  it('hides a service from the site', async () => {
    render(<Editor />)

    await userEvent.click(screen.getByRole('switch', { name: /^Escaliers, visible/ }))

    expect(current().map(({ visible }) => visible)).toEqual([true, false, true])
  })

  it('edits a service, one bullet per line', async () => {
    const { container } = render(<Editor />)
    await click('Cuisines')

    const bullets = screen.getByRole('textbox', { name: 'Points clés' })
    await userEvent.clear(bullets)
    await userEvent.type(bullets, 'Plans{Enter}Pose')
    await userEvent.type(screen.getByRole('textbox', { name: 'Description' }), ' Devis.')

    expect(current()[0]?.bullets).toEqual(['Plans', 'Pose'])
    expect(current()[0]?.description).toMatch(/ Devis\.$/)
    expect((await axe(container)).violations).toEqual([])
  })

  it('adds a service, ready to be named', async () => {
    render(<Editor />)

    await click('Ajouter une prestation')
    await userEvent.keyboard('Parquets')

    expect(titles().at(-1)).toBe('Parquets')
    expect(current().at(-1)?.id).toBeUndefined()
  })

  it('removes a service and keeps the focus in the list', async () => {
    render(<Editor />)
    await click('Escaliers')
    await click('Retirer cette prestation')

    expect(titles()).toEqual(['Cuisines', 'Dressings et placards'])
    expect(screen.getByText('Escaliers retirée')).toBeTruthy()
    expect(document.activeElement).toBe(button('Ajouter une prestation'))
  })

  it('stops at the shared limit', async () => {
    const full = Array.from({ length: MAX_SERVICES }, (_, index) => ({
      key: String(index),
      title: `Service ${String(index)}`,
      description: '',
      bullets: [],
      visible: true,
    }))
    render(<Editor services={full} />)

    await click('Ajouter une prestation')

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText(/maximum de/)).toBeTruthy()
  })

  it('opens a service in error', () => {
    render(<Editor errors={{ 'services.1.title': 'Trop court.' }} />)

    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Nom de la prestation' })
    expect(field.value).toBe('Escaliers')
    expect(field.getAttribute('aria-invalid')).toBe('true')
  })
})

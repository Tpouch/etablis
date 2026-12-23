import { MAX_SERVICE_AREA_COMMUNES, type ServiceArea } from '@etabli/shared/site'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { ServiceAreaEditor } from './service-area-editor'

const annecy = { name: 'Annecy', band: 'lt15' } as const
const onChange = vi.fn<(communes: ServiceArea['communes']) => void>()

function Editor({ communes = [annecy] }: Readonly<{ communes?: ServiceArea['communes'] }>) {
  const [draft, setDraft] = useState(communes)
  return (
    <ServiceAreaEditor
      communes={draft}
      onChange={(next) => {
        onChange(next)
        setDraft(next)
      }}
    />
  )
}

const nameField = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Commune à ajouter' })

beforeEach(() => {
  onChange.mockReset()
})

describe('ServiceAreaEditor', () => {
  it('adds a commune to the distance picked', async () => {
    const { container } = render(<Editor />)

    await userEvent.type(nameField(), ' Thônes ')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Distance' }), '15to30')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter la commune' }))

    expect(onChange).toHaveBeenCalledWith([annecy, { name: 'Thônes', band: '15to30' }])
    expect(nameField().value).toBe('')
    expect(screen.getByText('Thônes ajoutée')).toBeTruthy()
    expect((await axe(container)).violations).toEqual([])
  })

  it('adds with Enter, without submitting the form around it', async () => {
    const submit = vi.fn()
    render(
      <form onSubmit={submit}>
        <Editor />
        <button type="submit">Publier</button>
      </form>,
    )

    await userEvent.type(nameField(), 'Seynod{Enter}')

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(submit).not.toHaveBeenCalled()
  })

  it.each([
    ['annecy', /déjà dans la liste/],
    ['A', /au moins 2 caractères/],
  ])('refuses %s and says why', async (name, reason) => {
    render(<Editor />)

    await userEvent.type(nameField(), `${name}{Enter}`)

    expect(screen.getByText(reason)).toBeTruthy()
    expect(document.activeElement).toBe(nameField())
    expect(onChange).not.toHaveBeenCalled()
  })

  it('stops at the shared limit', async () => {
    const full = Array.from({ length: MAX_SERVICE_AREA_COMMUNES }, (_, index) => ({
      ...annecy,
      name: `Commune ${String(index)}`,
    }))
    render(<Editor communes={full} />)

    await userEvent.type(nameField(), 'Seynod{Enter}')

    expect(screen.getByText(/maximum de 60 communes/)).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('removes a commune and moves the focus to the field', async () => {
    render(<Editor />)

    await userEvent.click(screen.getByRole('button', { name: 'Retirer Annecy' }))

    expect(onChange).toHaveBeenCalledWith([])
    expect(screen.getByText('Annecy retirée')).toBeTruthy()
    expect(document.activeElement).toBe(nameField())
  })
})

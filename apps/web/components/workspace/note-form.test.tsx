import { noteCreateSchema } from '@etabli/shared/requests'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { NOTE_MAX_LENGTH, NoteForm, type NoteFormProps } from './note-form'

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox')

async function submit(note: string) {
  if (note !== '') await userEvent.type(field(), note)
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter la note' }))
}

describe('NoteForm', () => {
  it('sends the note, then empties the field and its counter', async () => {
    const action = vi
      .fn<NoteFormProps['action']>()
      .mockResolvedValue({ attempt: 1, content: '', error: null })
    const { container } = render(<NoteForm action={action} />)

    await submit('Rappeler jeudi')

    expect(action.mock.lastCall?.[1].get('content')).toBe('Rappeler jeudi')
    await screen.findByText('0 / 2000')
    expect(field().value).toBe('')
    expect((await axe(container)).violations).toEqual([])
  })

  it('keeps a refused note, shows why and moves the focus to it', async () => {
    const error = "Écrivez une note avant de l'ajouter."
    render(
      <NoteForm
        action={(_state, form) =>
          Promise.resolve({ attempt: 1, content: form.get('content') as string, error })
        }
      />,
    )

    await submit('   ')

    await screen.findByText(error)
    expect(field().value).toBe('   ')
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(field())
  })
})

it('lets the field hold as much as the shared schema accepts', () => {
  const accepts = (length: number) =>
    noteCreateSchema.safeParse({ content: 'a'.repeat(length) }).success

  expect(accepts(NOTE_MAX_LENGTH)).toBe(true)
  expect(accepts(NOTE_MAX_LENGTH + 1)).toBe(false)
})

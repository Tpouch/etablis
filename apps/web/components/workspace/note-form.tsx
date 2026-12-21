'use client'

import { Send } from 'lucide-react'
import { useActionState } from 'react'

import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'

export const NOTE_MAX_LENGTH = 2000

export type NoteFormState = {
  /** Counts the answers, so that each one starts a new field. */
  attempt: number
  /** What the field holds: empty once the note is added, the refused text otherwise. */
  content: string
  error: string | null
}

export type NoteFormProps = {
  /** A Server Action: reads the note from the `content` field. */
  action: (state: NoteFormState, form: FormData) => Promise<NoteFormState>
}

/** Adds an internal note to a request. A refused note stays in the field, with the reason. */
export function NoteForm({ action }: Readonly<NoteFormProps>) {
  const [state, formAction, pending] = useActionState(action, {
    attempt: 0,
    content: '',
    error: null,
  })
  return (
    <form action={formAction} className="flex flex-col items-start gap-3">
      <Textarea
        // A new field: React resets the form after an action, but not the character counter.
        key={state.attempt}
        label="Ajouter une note interne"
        name="content"
        maxLength={NOTE_MAX_LENGTH}
        defaultValue={state.content}
        error={state.error ?? undefined}
        autoFocus={state.error !== null}
        className="w-full"
      />
      <Button type="submit" variant="secondary" size="md" icon={Send} disabled={pending}>
        Ajouter la note
      </Button>
    </form>
  )
}

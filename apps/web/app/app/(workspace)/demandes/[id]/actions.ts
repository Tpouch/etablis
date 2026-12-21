'use server'

import { noteCreateSchema, requestDetailSchema, statusChangeSchema } from '@etabli/shared/requests'
import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'

import type { NoteFormState } from '../../../../../components/workspace/note-form'
import type { StatusMenuState } from '../../../../../components/workspace/status-menu'
import { ApiError, type ApiMethod } from '../../../../../lib/api'
import { workspaceSend } from '../../../../../lib/session'

const GONE = "Cette demande n'existe plus dans cette entreprise. Rechargez la page."
const FAILED = "L'enregistrement a échoué. Réessayez dans un instant."

/** Writes to the request, then renders the workspace again. Returns why it failed, if it did. */
async function write(
  method: ApiMethod,
  requestId: string,
  resource: 'status' | 'notes',
  body: unknown,
): Promise<string | null> {
  try {
    const path = `/api/app/requests/${encodeURIComponent(requestId)}/${resource}`
    const updated = await workspaceSend(method, path, body, requestDetailSchema)
    return updated === null ? GONE : null
  } catch (error) {
    // The redirect of an expired session is thrown too.
    unstable_rethrow(error)
    if (error instanceof ApiError && error.status === 422) {
      return "La demande a changé de statut entre-temps : ce changement n'est plus possible."
    }
    console.error(error)
    return FAILED
  } finally {
    // After a refusal too: the page then shows what the API holds.
    revalidatePath('/app', 'layout')
  }
}

export async function changeStatus(
  requestId: string,
  _state: StatusMenuState,
  form: FormData,
): Promise<StatusMenuState> {
  const change = statusChangeSchema.safeParse({ status: form.get('status') })
  if (!change.success) return { error: change.error.issues[0]?.message ?? FAILED }
  return { error: await write('PATCH', requestId, 'status', change.data) }
}

export async function addNote(
  requestId: string,
  state: NoteFormState,
  form: FormData,
): Promise<NoteFormState> {
  const typed = form.get('content')
  // A form sends its line breaks as CRLF, which would count twice against the length limit.
  const content = typeof typed === 'string' ? typed.replaceAll('\r\n', '\n') : ''
  const attempt = state.attempt + 1
  const note = noteCreateSchema.safeParse({ content })
  if (!note.success) return { attempt, content, error: note.error.issues[0]?.message ?? FAILED }
  const error = await write('POST', requestId, 'notes', note.data)
  return { attempt, content: error === null ? '' : content, error }
}

import type { QuoteStatus } from '@etabli/shared/enums'
import { Search } from 'lucide-react'
import Form from 'next/form'

import { INBOX_PATH } from './nav'

/** As much as `requestListQuerySchema` accepts. */
export const SEARCH_MAX_LENGTH = 80

export type RequestSearchProps = { q: string | undefined; status: QuoteStatus | undefined }

/** Searches the inbox, within the status on display. It starts again at the first page. */
export function RequestSearch({ q, status }: Readonly<RequestSearchProps>) {
  return (
    <Form
      action={INBOX_PATH}
      role="search"
      className="flex h-11 w-full items-center gap-2.5 border border-border-control bg-elevated pl-4 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-focus xl:w-90"
    >
      {status !== undefined && <input type="hidden" name="status" value={status} />}
      <input
        // A new field when the search changes elsewhere, as with "Effacer la recherche".
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={SEARCH_MAX_LENGTH}
        aria-label="Rechercher une demande"
        placeholder="Un nom, une commune, une référence"
        className="h-full min-w-0 flex-1 bg-transparent text-body-m shadow-none outline-none placeholder:text-text-tertiary"
      />
      <button
        type="submit"
        aria-label="Lancer la recherche"
        className="flex h-full w-11 shrink-0 items-center justify-center"
      >
        <Search size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </Form>
  )
}

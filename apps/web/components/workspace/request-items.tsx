import type { RequestListItem } from '@etabli/shared/requests'

import { RequestCard } from './request-card'
import { REQUEST_ROW_GRID, RequestRow } from './request-row'

/** Requests as rows on a wide screen and as cards below it; only one of the two is displayed. */
export function RequestItems({ requests }: Readonly<{ requests: readonly RequestListItem[] }>) {
  return (
    <>
      <div className="hidden border border-border-subtle bg-elevated p-3 xl:block">
        {/* Visual only: each row reads on its own. */}
        <div
          aria-hidden="true"
          className={`${REQUEST_ROW_GRID} py-3 text-label-s text-text-tertiary`}
        >
          <span className="col-start-2">Client</span>
          <span>Commune</span>
          <span>Référence</span>
          <span>Reçue</span>
          <span>Statut</span>
        </div>
        <ul>
          {requests.map((request) => (
            <li key={request.id} className="border-b border-border-subtle last:border-b-0">
              <RequestRow request={request} />
            </li>
          ))}
        </ul>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
        {requests.map((request) => (
          <li key={request.id}>
            <RequestCard request={request} />
          </li>
        ))}
      </ul>
    </>
  )
}

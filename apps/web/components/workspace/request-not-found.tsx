import Link from 'next/link'

import { Button } from '../ui/button'
import { INBOX_PATH } from './nav'
import { PageHeader } from './page-header'

/** For a request that does not exist, or belongs to another business: the API tells neither apart. */
export function RequestNotFound() {
  return (
    <>
      <PageHeader
        title="Demande introuvable"
        lead="Elle n'existe pas, ou plus, dans cette entreprise."
      />
      <Button asChild className="w-fit">
        <Link href={INBOX_PATH}>Voir les demandes</Link>
      </Button>
    </>
  )
}

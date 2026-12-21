'use client'

import { Button } from '../../components/ui/button'

/** When a page of the workspace, or its shell, cannot load: the API is down or refuses. */
export default function WorkspaceError({ retry }: Readonly<{ retry: () => void }>) {
  return (
    <main className="flex min-h-dvh max-w-160 flex-col items-start justify-center gap-6 px-6 lg:px-12">
      <h1 className="text-display-m">Impossible d&apos;afficher cette page.</h1>
      <p className="text-body-m text-text-secondary">
        Le service ne répond pas pour le moment. Vos demandes ne sont pas perdues.
      </p>
      <Button onClick={retry}>Réessayer</Button>
    </main>
  )
}

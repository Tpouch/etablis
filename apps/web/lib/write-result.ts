/** What a Server Action of the workspace answers: `error` says why nothing was saved. */
export type WriteResult<T = undefined> = { error: null; data: T } | { error: string }

export const OTHER_BUSINESS =
  "Une autre entreprise est active, sans doute dans un autre onglet. Rechargez la page avant d'enregistrer."

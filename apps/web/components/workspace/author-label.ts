/** Seeded rows, and those of a deleted account, have no author. */
export function authorLabel(authorName: string | null): string {
  return authorName ?? "Un membre de l'équipe"
}

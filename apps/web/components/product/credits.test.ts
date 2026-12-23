// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

import { PHOTO_CREDITS } from './credits'

/** The first three cells of each photo's row: its file, its author and the photo itself. */
const ROW =
  /^\| `(?<file>[^`]+)` +\| \[(?<author>[^\]]+)\]\((?<authorUrl>[^)]+)\) +\| \[(?<photo>[^\]]+)\]\((?<photoUrl>[^)]+)\)/gm

it('credits every seed photo as apps/api/seed/CREDITS.md does', () => {
  const markdown = readFileSync(new URL('../../../api/seed/CREDITS.md', import.meta.url), 'utf8')

  const rows = [...markdown.matchAll(ROW)].map((match) => ({ ...match.groups }))
  expect(rows).not.toHaveLength(0)
  // The markdown links carry the photo's title before its id; Unsplash only needs the id.
  expect(PHOTO_CREDITS).toEqual(
    rows.map((row) => ({ ...row, photoUrl: `https://unsplash.com/photos/${row.photo ?? ''}` })),
  )
})

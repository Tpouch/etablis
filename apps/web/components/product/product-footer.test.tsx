import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { ProductFooter } from './product-footer'

it('credits DevGoblin and links to the source, the legal notice and the licence', async () => {
  const { container } = render(<ProductFooter />)

  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(href('DevGoblin')).toBe('https://devgoblin.fr')
  expect(href('Code source')).toBe('https://github.com/Tpouch/etablis')
  expect(href('Mentions légales')).toBe('/mentions-legales')
  expect(href('Licence PolyForm Noncommercial')).toMatch(/LICENSE\.md$/)
  expect((await axe(container)).violations).toEqual([])
})

import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { BAIT_PATH } from './links'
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

it('hides a bait from people and assistive tools, not from who reads the code', () => {
  const { container } = render(<ProductFooter />)

  const bait = container.querySelector(`a[href="${BAIT_PATH}"]`)
  expect(bait?.hasAttribute('hidden')).toBe(true)
  expect(bait?.getAttribute('rel')).toBe('nofollow')
  expect(screen.queryByRole('link', { name: /administrateur/ })).toBeNull()
})

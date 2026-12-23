import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { axe } from 'vitest-axe'

import { PHOTO_CREDITS } from '../../../components/product/credits'
import LegalNoticePage from './page'

it('names the publisher and the licence, and credits every photo', async () => {
  const { container } = render(<LegalNoticePage />)

  expect(screen.getByRole('link', { name: 'devgoblin.fr' }).getAttribute('href')).toBe(
    'https://devgoblin.fr',
  )
  expect(screen.getByRole('link', { name: 'PolyForm Noncommercial 1.0.0' })).toBeTruthy()
  expect(screen.getByText(/adresse IP/)).toBeTruthy()
  const photos = screen.getAllByRole('link', { name: /^Photo / })
  expect(photos.map((link) => link.getAttribute('href'))).toEqual(
    PHOTO_CREDITS.map((credit) => credit.photoUrl),
  )
  expect((await axe(container)).violations).toEqual([])
})

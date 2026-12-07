import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import RootLayout from './layout'

// next/font is compiled away by Next; under Vitest only the class names it produces matter.
vi.mock('./fonts', () => ({ fontVariables: 'font-vars' }))

function renderLayout(): string {
  return renderToStaticMarkup(
    <RootLayout params={Promise.resolve({})}>
      <p>contenu</p>
    </RootLayout>,
  )
}

describe('RootLayout', () => {
  it('declares French as the document language and renders its children', () => {
    const html = renderLayout()

    expect(html).toContain('<html lang="fr"')
    expect(html).toContain('<p>contenu</p>')
  })

  it('declares the font variables on the root element', () => {
    expect(renderLayout()).toContain('class="font-vars"')
  })
})

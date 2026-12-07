import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import RootLayout from './layout'

describe('RootLayout', () => {
  it('declares French as the document language and renders its children', () => {
    const html = renderToStaticMarkup(
      <RootLayout params={Promise.resolve({})}>
        <p>contenu</p>
      </RootLayout>,
    )

    expect(html).toContain('<html lang="fr">')
    expect(html).toContain('<p>contenu</p>')
  })
})

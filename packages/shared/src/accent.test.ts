import { describe, expect, it } from 'vitest'

import { ACCENT_HEX } from './accent'
import { ACCENTS } from './enums'

describe('ACCENT_HEX', () => {
  it('maps every accent to its brand colour', () => {
    expect(ACCENT_HEX).toEqual({
      cordeau: '#2747D6',
      sapin: '#1F6B4A',
      brique: '#A3341F',
      ardoise: '#3E4C5E',
      chantier: '#C2410C',
    })
    expect(Object.keys(ACCENT_HEX)).toEqual([...ACCENTS])
  })
})

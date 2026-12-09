import { describe, expect, it } from 'vitest'

import { maskCommune, maskContactsInText, maskEmail, maskName, maskPhone } from './mask'

describe('maskName', () => {
  it.each([
    ['Claire Martin', 'C••••• M•••••'],
    ['  Jean-Pierre   de Lattre ', 'J••••• d••••• L•••••'],
    ['Al', 'A•••••'],
    ['Élodie', 'É•••••'],
    ['', ''],
  ])('masks %j as %j', (input, output) => {
    expect(maskName(input)).toBe(output)
  })
})

describe('maskEmail', () => {
  it.each([
    ['claire.martin@mail.example', 'c•••••@m•••.example'],
    ['x@sub.domain.example', 'x•••••@s•••.example'],
    ['jean.dupont@etu.univ-lyon1.fr', 'j•••••@e•••.fr'],
    ['julien@localhost', 'j•••••@l•••'],
    ['not-an-email', 'n•••••'],
    ['', ''],
  ])('masks %j as %j', (input, output) => {
    expect(maskEmail(input)).toBe(output)
  })
})

describe('maskPhone', () => {
  it.each([
    ['06 39 98 12 34', '06 •• •• •• 34'],
    ['0639981234', '06••••••34'],
    ['06.39.98.12.34', '06.••.••.••.34'],
    ['+33 6 39 98 12 34', '+33 • •• •• •• 34'],
    ['1234', '••••'],
    ['12 34', '•• ••'],
    ['7', '•'],
    ['12345', '12•45'],
    ['', ''],
  ])('masks %j as %j', (input, output) => {
    expect(maskPhone(input)).toBe(output)
  })
})

describe('maskCommune', () => {
  it.each([
    ['Seynod (74600)', 'S••••• (74•••)'],
    ['Annecy-le-Vieux(74940)', 'A••••• (74•••)'],
    ['Talloires', 'T•••••'],
    ['', ''],
  ])('masks %j as %j', (input, output) => {
    expect(maskCommune(input)).toBe(output)
  })
})

describe('maskContactsInText', () => {
  it('masks every email address and phone number inside free text', () => {
    const text =
      'Rappelez-moi au 06 39 98 12 34 ou au +33 4.50.12.34.56, ' +
      'ou écrivez à claire.martin@mail.example. Merci !'

    expect(maskContactsInText(text)).toBe(
      'Rappelez-moi au 06 •• •• •• 34 ou au +33 •.••.••.••.56, ' +
        'ou écrivez à c•••••@m•••.example. Merci !',
    )
  })

  it('keeps the punctuation around an address, and words that only hold an @', () => {
    expect(maskContactsInText('Écrire à <claire@mail.example>, ou @atelier sur place @')).toBe(
      'Écrire à <c•••••@m•••.example>, ou @atelier sur place @',
    )
  })

  it('masks a phone number written without separators, next to letters', () => {
    expect(maskContactsInText('tel:0639981234.')).toBe('tel:06••••••34.')
  })

  it('leaves dimensions, prices, dates and references alone', () => {
    const text =
      'Mur de 3,20 m sur 2,50 m, budget 5 000 €, chantier le 12/03/2027, réf. DEV-2026-0142.'
    expect(maskContactsInText(text)).toBe(text)
  })
})

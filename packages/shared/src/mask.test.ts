import { describe, expect, it } from 'vitest'

import { maskCommune, maskEmail, maskName, maskPhone } from './mask'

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

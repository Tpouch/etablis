import { describe, expect, it } from 'vitest'

import { emailSchema, phoneSchema, singleLineField, textField } from './fields'

function firstMessage(result: { error?: { issues: { message: string }[] } }): string | undefined {
  return result.error?.issues[0]?.message
}

describe('textField', () => {
  const schema = textField(2, 2000)

  it('trims the value', () => {
    expect(schema.parse('  Seynod  ')).toBe('Seynod')
  })

  it('explains a value that is too short, after trimming', () => {
    expect(firstMessage(schema.safeParse(' a '))).toBe('Saisissez au moins 2 caractères.')
  })

  it('explains a value that is too long, with French digit grouping', () => {
    expect(firstMessage(schema.safeParse('a'.repeat(2001)))).toBe(
      'Saisissez au plus 2\u00A0000 caractères.',
    )
  })

  it('says a required value is missing', () => {
    expect(firstMessage(textField(1, 80).safeParse('   '))).toBe('Ce champ est obligatoire.')
    expect(firstMessage(schema.safeParse(undefined))).toBe('Ce champ est obligatoire.')
  })

  it('uses custom messages when given', () => {
    const custom = textField(20, 30, { tooShort: 'Trop court.', tooLong: 'Trop long.' })
    expect(firstMessage(custom.safeParse('court'))).toBe('Trop court.')
    expect(firstMessage(custom.safeParse('a'.repeat(31)))).toBe('Trop long.')
  })

  it('allows an empty value when the minimum is 0', () => {
    expect(textField(0, 10).parse('')).toBe('')
  })

  it('keeps line breaks but refuses the NUL character, which Postgres cannot store', () => {
    expect(schema.parse('Un\nDeux')).toBe('Un\nDeux')
    expect(firstMessage(schema.safeParse('Un\u0000Deux'))).toBe(
      'Ce champ contient un caractère non autorisé.',
    )
  })
})

describe('singleLineField', () => {
  const schema = singleLineField(2, 80)

  it('trims the value and keeps the length rules of textField', () => {
    expect(schema.parse('  Seynod (74600) ')).toBe('Seynod (74600)')
    expect(firstMessage(schema.safeParse('a'))).toBe('Saisissez au moins 2 caractères.')
  })

  it.each(['Claire\nMartin', 'Claire\r\nMartin', 'Claire\tMartin', 'Claire\u0000', 'A\u007F'])(
    'refuses the control characters of %j',
    (value) => {
      expect(firstMessage(schema.safeParse(value))).toBe('Saisissez ce champ sur une seule ligne.')
    },
  )

  it('accepts accents and non-breaking spaces', () => {
    expect(schema.parse('Élodie Faure')).toBe('Élodie Faure')
  })
})

describe('phoneSchema', () => {
  it.each([
    '06 39 98 12 34',
    '0639981234',
    '06.39.98.12.34',
    '06-39-98-12-34',
    '+33 6 39 98 12 34',
    '+33639981234',
  ])('accepts %j', (phone) => {
    expect(phoneSchema.parse(phone)).toBe(phone)
  })

  it.each(['1234', '00 39 98 12 34', '06 39 98 12', '+44 6 39 98 12 34', '06 39 98 12 34 56'])(
    'rejects %j with a French message',
    (phone) => {
      expect(firstMessage(phoneSchema.safeParse(phone))).toBe(
        'Numéro de téléphone invalide, par exemple 06 12 34 56 78.',
      )
    },
  )

  it('trims the value', () => {
    expect(phoneSchema.parse(' 06 39 98 12 34 ')).toBe('06 39 98 12 34')
  })

  it('accepts non-breaking spaces as separators', () => {
    const phone = ['06', '39', '98', '12', '34'].join('\u00A0')
    expect(phoneSchema.safeParse(phone).success).toBe(true)
  })

  it.each([
    ['line feeds', '\n'],
    ['tabs', '\t'],
    ['carriage returns', '\r'],
  ])('rejects %s as separators', (_name, separator) => {
    const phone = ['06', '39', '98', '12', '34'].join(separator)
    expect(phoneSchema.safeParse(phone).success).toBe(false)
    expect(phoneSchema.safeParse(`+33${separator}6 39 98 12 34`).success).toBe(false)
  })
})

describe('emailSchema', () => {
  it('accepts an email address', () => {
    expect(emailSchema.parse('claire.martin@mail.example')).toBe('claire.martin@mail.example')
  })

  it('trims the value before validating it', () => {
    expect(emailSchema.parse('claire@mail.fr ')).toBe('claire@mail.fr')
    expect(emailSchema.parse(' claire@mail.fr')).toBe('claire@mail.fr')
  })

  it('rejects a missing value with the same French message', () => {
    expect(firstMessage(emailSchema.safeParse(undefined))).toBe(
      'Adresse email invalide, par exemple nom@exemple.fr.',
    )
  })

  it.each(['claire', 'claire@', '@mail.example', ''])(
    'rejects %j with a French message',
    (email) => {
      expect(firstMessage(emailSchema.safeParse(email))).toBe(
        'Adresse email invalide, par exemple nom@exemple.fr.',
      )
    },
  )

  it('rejects an address longer than 254 characters', () => {
    const email = `${'a'.repeat(64)}@${'b'.repeat(190)}.example`
    expect(emailSchema.safeParse(email).success).toBe(false)
  })
})

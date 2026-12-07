import { describe, expect, it } from 'vitest'

import {
  MAX_PHOTO_BYTES,
  MAX_QUOTE_PHOTOS,
  formatNames,
  PHOTO_MIME_TYPES,
  type QuoteRequestCreate,
  quoteBudgetStepSchema,
  quoteConsentStepSchema,
  quoteContactStepSchema,
  quoteDescriptionStepSchema,
  quoteRequestCreateSchema,
  quoteRequestCreatedSchema,
  quoteTimeframeStepSchema,
  quoteWorkStepSchema,
} from './quote-request'

const validRequest: QuoteRequestCreate = {
  serviceId: 'svc-dressing',
  workType: 'Agencement et dressing',
  description: 'Dressing sur mesure, chambre parentale, environ 3 m.',
  commune: 'Seynod (74600)',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  timeframeDependsOnOtherWork: false,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  consent: true,
  website: '',
}

function messagesFor(input: unknown, path: string): string[] {
  const result = quoteRequestCreateSchema.safeParse(input)
  return (result.error?.issues ?? [])
    .filter((issue) => issue.path.join('.') === path)
    .map((issue) => issue.message)
}

describe('quoteRequestCreateSchema', () => {
  it('accepts a complete request', () => {
    expect(quoteRequestCreateSchema.parse(validRequest)).toEqual(validRequest)
  })

  it('accepts "Autre projet", with no service', () => {
    const request = { ...validRequest, serviceId: null, workType: 'Autre projet' }
    expect(quoteRequestCreateSchema.parse(request).serviceId).toBeNull()
  })

  it('accepts a request without the honeypot field', () => {
    const result = quoteRequestCreateSchema.safeParse({ ...validRequest, website: undefined })
    expect(result.success).toBe(true)
  })

  it('lets a filled honeypot through, so the API can drop the request silently', () => {
    expect(quoteRequestCreateSchema.parse({ ...validRequest, website: 'x' }).website).toBe('x')
  })

  it('rejects a request without consent', () => {
    expect(messagesFor({ ...validRequest, consent: false }, 'consent')).toEqual([
      'Votre accord est nécessaire pour envoyer la demande.',
    ])
  })

  it('rejects an invalid phone number', () => {
    expect(messagesFor({ ...validRequest, phone: '1234' }, 'phone')).toEqual([
      'Numéro de téléphone invalide, par exemple 06 12 34 56 78.',
    ])
  })

  it('rejects a 19-character description', () => {
    const description = 'a'.repeat(19)
    expect(messagesFor({ ...validRequest, description }, 'description')).toEqual([
      'Décrivez votre projet en 20 caractères au moins.',
    ])
  })

  it('accepts a 20-character description', () => {
    const description = 'a'.repeat(20)
    expect(quoteRequestCreateSchema.safeParse({ ...validRequest, description }).success).toBe(true)
  })

  it('reports every missing field in French', () => {
    const result = quoteRequestCreateSchema.safeParse({})
    expect(result.success).toBe(false)
    for (const issue of result.error?.issues ?? []) {
      // Zod's English default reads "Invalid input: expected string, received undefined".
      expect(issue.message).not.toMatch(/Invalid input|expected/)
    }
  })
})

describe('step schemas', () => {
  it('validate each step on its own', () => {
    expect(quoteWorkStepSchema.safeParse(validRequest).success).toBe(true)
    expect(quoteDescriptionStepSchema.safeParse(validRequest).success).toBe(true)
    expect(quoteBudgetStepSchema.safeParse(validRequest).success).toBe(true)
    expect(quoteTimeframeStepSchema.safeParse(validRequest).success).toBe(true)
    expect(quoteContactStepSchema.safeParse(validRequest).success).toBe(true)
    expect(quoteConsentStepSchema.safeParse(validRequest).success).toBe(true)
  })

  it('require a work type', () => {
    const result = quoteWorkStepSchema.safeParse({ serviceId: null, workType: ' ' })
    expect(result.error?.issues[0]?.message).toBe('Choisissez un type de travaux.')
  })

  it('require a commune', () => {
    const result = quoteDescriptionStepSchema.safeParse({
      description: validRequest.description,
      commune: 'S',
    })
    expect(result.error?.issues[0]?.message).toBe('Indiquez la commune des travaux.')
  })

  it('require a budget', () => {
    const result = quoteBudgetStepSchema.safeParse({})
    expect(result.error?.issues[0]?.message).toBe('Choisissez un budget.')
  })

  it('require a timeframe', () => {
    const result = quoteTimeframeStepSchema.safeParse({ timeframeDependsOnOtherWork: true })
    expect(result.error?.issues[0]?.message).toBe('Choisissez un délai.')
  })

  it('require a name of 2 characters or more', () => {
    const result = quoteContactStepSchema.safeParse({ ...validRequest, name: 'C' })
    expect(result.error?.issues[0]?.message).toBe('Indiquez votre nom.')
  })

  it('keep the name, the commune and the work type on one line', () => {
    for (const path of ['name', 'commune', 'workType']) {
      expect(messagesFor({ ...validRequest, [path]: 'Claire\nBcc: x@spam.example' }, path)).toEqual(
        ['Saisissez ce champ sur une seule ligne.'],
      )
    }
  })

  it('let the description span several lines', () => {
    const description = 'Dressing sur mesure.\nChambre parentale, environ 3 m.'
    expect(quoteRequestCreateSchema.parse({ ...validRequest, description }).description).toBe(
      description,
    )
  })
})

describe('quoteRequestCreatedSchema', () => {
  it('carries the reference', () => {
    expect(quoteRequestCreatedSchema.parse({ reference: 'DEV-2026-0142' })).toEqual({
      reference: 'DEV-2026-0142',
    })
  })
})

describe('photo limits', () => {
  it('allows 5 photos of 8 MB', () => {
    expect(MAX_QUOTE_PHOTOS).toBe(5)
    expect(MAX_PHOTO_BYTES).toBe(8 * 1024 * 1024)
  })

  it('accepts JPEG, PNG and WebP only', () => {
    expect(PHOTO_MIME_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp'])
  })
})

describe('formatNames', () => {
  it('names the formats of a list the way the forms do', () => {
    expect(formatNames(PHOTO_MIME_TYPES)).toBe('JPG, PNG ou WebP')
    expect(formatNames(['image/png', 'image/webp'])).toBe('PNG ou WebP')
  })
})

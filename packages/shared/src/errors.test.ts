import { describe, expect, it } from 'vitest'

import { apiErrorSchema } from './errors'

describe('apiErrorSchema', () => {
  it.each([
    { error: 'not_found' },
    { error: 'payload_too_large', message: 'Request body is too large' },
    {
      error: 'invalid_request',
      issues: [
        { path: ['commune'], message: 'Indiquez la commune des travaux.' },
        { path: ['services', '0', 'title'], message: 'Saisissez au moins 2 caractères.' },
        { path: [], message: 'Une même prestation apparaît deux fois.' },
      ],
    },
  ])('parses %j', (body) => {
    expect(apiErrorSchema.parse(body)).toEqual(body)
  })

  it.each([
    'Bad gateway',
    { message: 'no code' },
    { error: 'invalid_request', issues: [{ instancePath: '/page', message: 'x' }] },
  ])('refuses %j', (body) => {
    expect(apiErrorSchema.safeParse(body).success).toBe(false)
  })
})

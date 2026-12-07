import { describe, expect, it } from 'vitest'
import { loadEnv } from './env'

const required = {
  DATABASE_URL: 'postgres://x',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  REVALIDATE_SECRET: 'b'.repeat(32),
}

describe('loadEnv', () => {
  it('applies the development defaults', () => {
    const env = loadEnv(required)

    expect(env.PORT).toBe(4000)
    expect(env.ROOT_DOMAIN).toBe('localhost')
    expect(env.NODE_ENV).toBe('development')
    expect(env.PUBLIC_ORIGIN).toBe('http://localhost:3000')
    expect(env.STORAGE_DIR).toBe('./var/storage')
    expect(env.SMTP_URL).toBe('smtp://localhost:1025')
    expect(env.MAIL_FROM).toBe('Établi <no-reply@etabli.devgoblin.fr>')
    expect(env.MAILPIT_API_URL).toBe('http://localhost:8025')
    expect(env.WEB_INTERNAL_URL).toBe('http://localhost:3000')
    expect(env.DEMO_SWEEP_ENABLED).toBe(true)
    expect(env.DEMO_IDLE_MINUTES).toBe(120)
    expect(env.DEMO_MAX_LIVE_INSTANCES).toBe(200)
    expect(env.TRUST_PROXY).toBe('loopback')
  })

  it('parses numbers and booleans from strings', () => {
    const env = loadEnv({
      ...required,
      PORT: '4100',
      DEMO_SWEEP_ENABLED: 'false',
      DEMO_IDLE_MINUTES: '30',
      DEMO_MAX_LIVE_INSTANCES: '50',
    })

    expect(env.PORT).toBe(4100)
    expect(env.DEMO_SWEEP_ENABLED).toBe(false)
    expect(env.DEMO_IDLE_MINUTES).toBe(30)
    expect(env.DEMO_MAX_LIVE_INSTANCES).toBe(50)
  })

  it('throws when DATABASE_URL is missing', () => {
    expect(() => loadEnv({ ...required, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/)
  })

  it('rejects secrets shorter than 32 characters', () => {
    expect(() => loadEnv({ ...required, BETTER_AUTH_SECRET: 'short' })).toThrow(
      /BETTER_AUTH_SECRET/,
    )
    expect(() => loadEnv({ ...required, REVALIDATE_SECRET: 'short' })).toThrow(/REVALIDATE_SECRET/)
  })

  it('never echoes secret values in its error', () => {
    const secret = 'leaky-secret-value'

    try {
      loadEnv({ ...required, BETTER_AUTH_SECRET: secret })
      expect.unreachable()
    } catch (error) {
      expect(String(error)).not.toContain(secret)
    }
  })

  describe('in production', () => {
    const production = {
      ...required,
      NODE_ENV: 'production',
      PUBLIC_ORIGIN: 'https://etabli.example',
      ROOT_DOMAIN: 'etabli.example',
      WEB_INTERNAL_URL: 'http://web:3000',
      MAILPIT_API_URL: 'http://mailpit:8025',
      SMTP_URL: 'smtp://mailpit:1025',
      STORAGE_DIR: '/var/lib/etabli/storage',
      TRUST_PROXY: 'loopback, 172.16.0.0/12',
    }

    it('accepts explicit settings', () => {
      expect(loadEnv(production).PUBLIC_ORIGIN).toBe('https://etabli.example')
    })

    it.each([
      'PUBLIC_ORIGIN',
      'ROOT_DOMAIN',
      'WEB_INTERNAL_URL',
      'MAILPIT_API_URL',
      'SMTP_URL',
      'STORAGE_DIR',
      'TRUST_PROXY',
    ])('requires %s', (key) => {
      expect(() => loadEnv({ ...production, [key]: undefined })).toThrow(key)
    })

    it('requires an https PUBLIC_ORIGIN', () => {
      expect(() => loadEnv({ ...production, PUBLIC_ORIGIN: 'http://etabli.example' })).toThrow(
        /PUBLIC_ORIGIN/,
      )
    })

    it('requires an absolute STORAGE_DIR, which a volume can hold', () => {
      expect(() => loadEnv({ ...production, STORAGE_DIR: './var/storage' })).toThrow(/STORAGE_DIR/)
    })

    it.each(['mailpit:1025', 'http://mailpit:1025'])('rejects the SMTP_URL %s', (url) => {
      expect(() => loadEnv({ ...production, SMTP_URL: url })).toThrow(/SMTP_URL/)
    })

    it('accepts an smtps SMTP_URL', () => {
      expect(loadEnv({ ...production, SMTP_URL: 'smtps://mail.example:465' }).SMTP_URL).toBe(
        'smtps://mail.example:465',
      )
    })

    it('requires PUBLIC_ORIGIN to be served on ROOT_DOMAIN', () => {
      expect(() => loadEnv({ ...production, ROOT_DOMAIN: 'other.example' })).toThrow(
        /PUBLIC_ORIGIN/,
      )
      expect(() => loadEnv({ ...production, PUBLIC_ORIGIN: 'https://www.etabli.example' })).toThrow(
        /PUBLIC_ORIGIN/,
      )
    })

    it('compares the hosts without case nor port', () => {
      const settings = {
        ...production,
        PUBLIC_ORIGIN: 'https://Etabli.example:8443',
        ROOT_DOMAIN: 'ETABLI.example',
      }

      expect(() => loadEnv(settings)).not.toThrow()
    })

    it.each(['BETTER_AUTH_SECRET', 'REVALIDATE_SECRET'])('rejects a placeholder %s', (key) => {
      const placeholder = 'test-only-not-a-secret'.padEnd(32, '-')

      expect(() => loadEnv({ ...production, [key]: placeholder })).toThrow(key)
    })
  })
})

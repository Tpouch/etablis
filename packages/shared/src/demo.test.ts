import { describe, expect, it } from 'vitest'

import {
  type DemoInstanceCreated,
  type DemoMail,
  type DemoSession,
  demoInstanceCreatedSchema,
  demoKeySchema,
  demoMailSchema,
  demoMailSummarySchema,
  demoSessionSchema,
  TEMPLATE_SLUGS,
} from './demo'
import { slugSchema } from './slug'

const session: DemoSession = {
  key: 'ab2c7d',
  expiresAt: '2026-12-10T09:00:00.000Z',
  organizations: [
    {
      id: 'org-1',
      slug: 'menuiserie-lambert--ab2c7d',
      name: 'Menuiserie Lambert',
      shortName: 'Lambert',
      showcaseUrl: 'http://menuiserie-lambert--ab2c7d.localhost:3000',
    },
    {
      id: 'org-2',
      slug: 'morel-paysage--ab2c7d',
      name: 'Morel Paysage',
      shortName: 'Morel',
      showcaseUrl: 'https://morel-paysage--ab2c7d.etabli.devgoblin.fr',
    },
  ],
  credentials: { email: 'julien.ab2c7d@lambert.example' },
}

const mail: DemoMail = {
  id: 'mail-1',
  from: { name: 'Menuiserie Lambert', address: 'no-reply@lambert.example' },
  to: [{ name: 'C••••• M•••••', address: 'demo-ab2c7d@demo.etabli.invalid' }],
  subject: 'Votre demande a bien été reçue',
  snippet: 'Bonjour C•••••, merci pour votre demande de devis',
  createdAt: '2026-12-07T09:28:00.000Z',
  html: '<p>Bonjour C•••••,</p>',
  text: 'Bonjour C•••••,',
}

describe('demoKeySchema', () => {
  it.each(['ab2c7d', 'zzzzzz', '234567'])('accepts %j', (key) => {
    expect(demoKeySchema.parse(key)).toBe(key)
  })

  it.each(['ab2c7', 'ab2c7d8', 'AB2C7D', 'ab1c8d', 'ab-c7d'])('rejects %j', (key) => {
    expect(demoKeySchema.safeParse(key).success).toBe(false)
  })
})

describe('demoInstanceCreatedSchema', () => {
  const created: DemoInstanceCreated = {
    key: 'ab2c7d',
    expiresAt: '2026-12-10T09:00:00.000Z',
    redirectTo: '/app',
    credentials: { email: 'julien.ab2c7d@lambert.example', password: 'Zq3v9KcW1xR8tYbN2mLp0g' },
  }

  it('redirects to the workspace', () => {
    expect(demoInstanceCreatedSchema.parse(created)).toEqual(created)
    expect(demoInstanceCreatedSchema.safeParse({ ...created, redirectTo: '/' }).success).toBe(false)
  })

  it('returns the credentials once, password included', () => {
    const { credentials, ...withoutCredentials } = created
    expect(demoInstanceCreatedSchema.parse(created).credentials).toEqual(credentials)
    expect(demoInstanceCreatedSchema.safeParse(withoutCredentials).success).toBe(false)
    const withoutPassword = { ...created, credentials: { email: credentials.email } }
    expect(demoInstanceCreatedSchema.safeParse(withoutPassword).success).toBe(false)
  })

  it.each([
    { email: 'julien.ab2c7d@lambert.example', password: '' },
    { email: 'julien', password: 'Zq3v9KcW1xR8tYbN2mLp0g' },
  ])('rejects the credentials %j', (credentials) => {
    expect(demoInstanceCreatedSchema.safeParse({ ...created, credentials }).success).toBe(false)
  })
})

describe('demoSessionSchema', () => {
  it('parses a session with both businesses and the sign-in email', () => {
    expect(demoSessionSchema.parse(session)).toEqual(session)
  })

  it('never carries the password', () => {
    const withPassword = {
      ...session,
      credentials: { ...session.credentials, password: 'Zq3v9KcW1xR8tYbN2mLp0g' },
    }
    expect(demoSessionSchema.parse(withPassword).credentials).not.toHaveProperty('password')
  })

  it('requires absolute showcase URLs', () => {
    const [lambert] = session.organizations
    const invalid = { ...session, organizations: [{ ...lambert, showcaseUrl: '/sites/x' }] }
    expect(demoSessionSchema.safeParse(invalid).success).toBe(false)
  })
})

describe('demo mails', () => {
  it('parses a full message', () => {
    expect(demoMailSchema.parse(mail)).toEqual(mail)
  })

  it('parses a summary without the bodies', () => {
    const summary = demoMailSummarySchema.parse(mail)
    expect(summary).toMatchObject({ id: mail.id, subject: mail.subject })
    expect(summary).not.toHaveProperty('html')
    expect(summary).not.toHaveProperty('text')
  })
})

describe('TEMPLATE_SLUGS', () => {
  it('holds valid business slugs, Lambert first', () => {
    for (const slug of TEMPLATE_SLUGS) expect(slugSchema.parse(slug)).toBe(slug)
    expect(TEMPLATE_SLUGS[0]).toBe('menuiserie-lambert')
  })
})

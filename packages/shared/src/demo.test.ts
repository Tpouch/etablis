import { describe, expect, it } from 'vitest'

import {
  type DemoMail,
  type DemoSession,
  demoInstanceCreatedSchema,
  demoKeySchema,
  demoMailSchema,
  demoMailSummarySchema,
  demoSessionSchema,
} from './demo'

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
  credentials: { email: 'julien.ab2c7d@lambert.example', password: 'demo-etabli-2026' },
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
  it('redirects to the workspace', () => {
    const created = { key: 'ab2c7d', expiresAt: '2026-12-10T09:00:00.000Z', redirectTo: '/app' }
    expect(demoInstanceCreatedSchema.parse(created)).toEqual(created)
    expect(demoInstanceCreatedSchema.safeParse({ ...created, redirectTo: '/' }).success).toBe(false)
  })
})

describe('demoSessionSchema', () => {
  it('parses a session with both businesses and the credentials', () => {
    expect(demoSessionSchema.parse(session)).toEqual(session)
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

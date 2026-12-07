import { describe, expect, it } from 'vitest'

import {
  type ServicesUpdate,
  type SiteSettingsUpdate,
  type SiteView,
  serviceAreaSchema,
  servicesUpdateSchema,
  siteEditSchema,
  siteLogoSchema,
  siteSettingsUpdateSchema,
  siteViewSchema,
} from './site'

const settings: SiteSettingsUpdate = {
  tagline: 'Menuisier à Annecy depuis 2009.',
  description: 'Cuisines, escaliers et dressings, dessinés avec vous.',
  phone: '04 65 71 12 34',
  email: 'contact@lambert.example',
  address: '12 rue des Artisans, 74940 Annecy',
  accent: 'cordeau',
  serviceArea: {
    communes: [
      { name: 'Annecy', band: 'lt15' },
      { name: 'Thônes', band: '15to30' },
    ],
  },
}

const view: SiteView = {
  organization: {
    slug: 'menuiserie-lambert',
    name: 'Menuiserie Lambert',
    shortName: 'Lambert',
    trade: 'Menuisier',
    city: 'Annecy',
  },
  acceptsRequests: false,
  settings: { ...settings, logoUrl: null, heroPhotoUrl: '/api/files/public/hero.webp' },
  services: [
    {
      id: 'svc-1',
      title: 'Cuisines',
      description: 'Plans en chêne, noyer ou frêne.',
      bullets: ['Pose et raccords'],
      photoUrl: null,
    },
  ],
  projects: [
    {
      id: 'prj-1',
      title: 'Escalier rénové en frêne',
      category: 'Escaliers',
      city: 'Talloires',
      year: 2025,
      description: 'Rénovation complète.',
      photos: [
        { url: '/api/files/public/before.webp', role: 'before' },
        { url: '/api/files/public/after.webp', role: 'after' },
        { url: '/api/files/public/detail.webp', role: null },
      ],
    },
  ],
}

function service(title: string): ServicesUpdate['services'][number] {
  return { title, description: '', bullets: [], visible: true }
}

describe('siteViewSchema', () => {
  it('parses a public site view', () => {
    expect(siteViewSchema.parse(view)).toEqual(view)
  })

  it('rejects an unknown accent', () => {
    const invalid = { ...view, settings: { ...view.settings, accent: 'fuchsia' } }
    expect(siteViewSchema.safeParse(invalid).success).toBe(false)
  })
})

describe('siteSettingsUpdateSchema', () => {
  it('accepts the editable settings', () => {
    expect(siteSettingsUpdateSchema.parse(settings)).toEqual(settings)
  })

  it('does not accept URLs', () => {
    const parsed = siteSettingsUpdateSchema.parse({ ...settings, logoUrl: '/evil.webp' })
    expect(parsed).not.toHaveProperty('logoUrl')
  })

  it('explains an invalid accent in French', () => {
    const result = siteSettingsUpdateSchema.safeParse({ ...settings, accent: 'fuchsia' })
    expect(result.error?.issues[0]?.message).toBe('Choisissez une des couleurs proposées.')
  })

  it('rejects a description longer than 300 characters', () => {
    const result = siteSettingsUpdateSchema.safeParse({ ...settings, description: 'a'.repeat(301) })
    expect(result.success).toBe(false)
  })

  it('validates the contact details', () => {
    expect(siteSettingsUpdateSchema.safeParse({ ...settings, phone: '12' }).success).toBe(false)
    expect(siteSettingsUpdateSchema.safeParse({ ...settings, email: 'x' }).success).toBe(false)
  })
})

describe('serviceAreaSchema', () => {
  it('rejects an unknown band', () => {
    const result = serviceAreaSchema.safeParse({ communes: [{ name: 'Annecy', band: 'far' }] })
    expect(result.error?.issues[0]?.message).toBe('Choisissez une distance.')
  })
})

describe('servicesUpdateSchema', () => {
  it('accepts new and existing services, in display order', () => {
    const update: ServicesUpdate = {
      services: [{ ...service('Cuisines'), id: 'svc-1', bullets: ['Pose'] }, service('Escaliers')],
    }
    expect(servicesUpdateSchema.parse(update)).toEqual(update)
  })

  it('allows 12 services and 6 bullets at most', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => service(`Prestation ${String(i)}`))
    expect(servicesUpdateSchema.safeParse({ services: twelve }).success).toBe(true)
    expect(
      servicesUpdateSchema.safeParse({ services: [...twelve, service('Une de trop')] }).error
        ?.issues[0]?.message,
    ).toBe('Saisissez 12 prestations au plus.')

    const bullets = Array.from({ length: 7 }, (_, i) => `Point ${String(i)}`)
    expect(
      servicesUpdateSchema.safeParse({ services: [{ ...service('Cuisines'), bullets }] }).error
        ?.issues[0]?.message,
    ).toBe('Saisissez 6 points au plus.')
  })

  it('requires a title', () => {
    const result = servicesUpdateSchema.safeParse({ services: [service(' ')] })
    expect(result.error?.issues[0]?.message).toBe('Saisissez au moins 2 caractères.')
  })
})

describe('siteEditSchema', () => {
  it('returns the editable settings and every service', () => {
    const edit = {
      settings: { ...settings, logoUrl: null },
      services: [{ ...service('Cuisines'), id: 'svc-1', visible: false, photoUrl: null }],
    }
    expect(siteEditSchema.parse(edit)).toEqual(edit)
  })
})

describe('siteLogoSchema', () => {
  it('carries the logo URL', () => {
    expect(siteLogoSchema.parse({ logoUrl: '/logo.webp' })).toEqual({ logoUrl: '/logo.webp' })
  })
})

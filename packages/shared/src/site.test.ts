import { describe, expect, it } from 'vitest'

import { publicFileUrl } from './files'

import {
  type OrganizationProfile,
  type ServicesUpdate,
  type SiteSettingsUpdate,
  type SiteView,
  LOGO_MIME_TYPES,
  organizationProfileSchema,
  serviceAreaSchema,
  servicesUpdateSchema,
  siteEditSchema,
  siteHeroPhotoSchema,
  siteLogoSchema,
  siteSettingsUpdateSchema,
  siteViewSchema,
} from './site'

const profile: OrganizationProfile = {
  name: 'Menuiserie Lambert',
  shortName: 'Lambert',
  trade: 'Menuisier',
  city: 'Annecy',
}

const siteSettings: Omit<SiteSettingsUpdate, 'profile'> = {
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

const settings: SiteSettingsUpdate = { ...siteSettings, profile }

const view: SiteView = {
  organization: { slug: 'menuiserie-lambert', ...profile },
  acceptsRequests: false,
  settings: { ...siteSettings, logoUrl: null, heroPhotoUrl: publicFileUrl('org-1', 'hero.webp') },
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
        { url: publicFileUrl('org-1', 'before.webp'), role: 'before' },
        { url: publicFileUrl('org-1', 'after.webp'), role: 'after' },
        { url: publicFileUrl('org-1', 'detail.webp'), role: null },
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

describe('organizationProfileSchema', () => {
  it('accepts the business profile', () => {
    expect(organizationProfileSchema.parse(profile)).toEqual(profile)
  })

  it('does not let the slug change, because it is the site URL', () => {
    const parsed = organizationProfileSchema.parse({ ...profile, slug: 'autre-site' })
    expect(parsed).not.toHaveProperty('slug')
  })

  it('keeps the short name to 12 characters, in French', () => {
    const result = organizationProfileSchema.safeParse({ ...profile, shortName: 'Menuiserie L.' })
    expect(result.error?.issues[0]?.message).toBe('Saisissez au plus 12 caractères.')
    expect(organizationProfileSchema.safeParse({ ...profile, shortName: 'L' }).success).toBe(true)
  })

  it.each([
    ['name', 'M', 'a'.repeat(81)],
    ['trade', 'M', 'a'.repeat(61)],
    ['city', 'A', 'a'.repeat(81)],
  ])('bounds the %s', (field, tooShort, tooLong) => {
    expect(organizationProfileSchema.safeParse({ ...profile, [field]: tooShort }).success).toBe(
      false,
    )
    expect(organizationProfileSchema.safeParse({ ...profile, [field]: tooLong }).success).toBe(
      false,
    )
  })

  it('is required in the settings update', () => {
    expect(siteSettingsUpdateSchema.safeParse(siteSettings).success).toBe(false)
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

  it('rejects the same service twice, in French', () => {
    const services = [
      { ...service('Cuisines'), id: 'svc-1' },
      { ...service('Escaliers'), id: 'svc-1' },
    ]
    const result = servicesUpdateSchema.safeParse({ services })
    expect(result.error?.issues[0]?.message).toBe('Une même prestation apparaît deux fois.')
  })

  it('accepts several new services, which have no id yet', () => {
    const services = [service('Cuisines'), service('Escaliers')]
    expect(servicesUpdateSchema.safeParse({ services }).success).toBe(true)
  })

  it('requires a title', () => {
    const result = servicesUpdateSchema.safeParse({ services: [service(' ')] })
    expect(result.error?.issues[0]?.message).toBe('Saisissez au moins 2 caractères.')
  })
})

describe('siteEditSchema', () => {
  it('returns the editable settings and every service', () => {
    const edit = {
      settings: { ...settings, logoUrl: null, heroPhotoUrl: publicFileUrl('org-1', 'hero.webp') },
      services: [{ ...service('Cuisines'), id: 'svc-1', visible: false, photoUrl: null }],
    }
    expect(siteEditSchema.parse(edit)).toEqual(edit)
    expect(siteEditSchema.parse(edit).settings.profile).toEqual(profile)
  })

  it('requires the hero photo URL, null when there is none', () => {
    const edit = { settings: { ...settings, logoUrl: null }, services: [] }
    expect(siteEditSchema.safeParse(edit).success).toBe(false)
    const withoutPhoto = { ...edit, settings: { ...edit.settings, heroPhotoUrl: null } }
    expect(siteEditSchema.parse(withoutPhoto).settings.heroPhotoUrl).toBeNull()
  })

  it('keeps the file URLs out of the settings update', () => {
    const update = siteSettingsUpdateSchema.parse({
      ...settings,
      logoUrl: '/evil.webp',
      heroPhotoUrl: '/evil.webp',
    })
    expect(update).not.toHaveProperty('heroPhotoUrl')
  })
})

describe('siteHeroPhotoSchema', () => {
  it('carries the hero photo URL', () => {
    const hero = { heroPhotoUrl: publicFileUrl('org-1', 'hero.webp') }
    expect(siteHeroPhotoSchema.parse(hero)).toEqual(hero)
    expect(siteHeroPhotoSchema.safeParse({ heroPhotoUrl: null }).success).toBe(false)
  })
})

describe('LOGO_MIME_TYPES', () => {
  it('accepts PNG and WebP only, which keep transparency', () => {
    expect(LOGO_MIME_TYPES).toEqual(['image/png', 'image/webp'])
  })
})

describe('siteLogoSchema', () => {
  it('carries the logo URL', () => {
    const logo = { logoUrl: publicFileUrl('org-1', 'logo/logo-0123456789ab.webp') }
    expect(siteLogoSchema.parse(logo)).toEqual(logo)
  })

  it('refuses a URL the files module does not serve', () => {
    expect(siteLogoSchema.safeParse({ logoUrl: '/logo.webp' }).success).toBe(false)
  })
})

describe('single-line fields', () => {
  it.each(['name', 'shortName', 'trade', 'city'])('refuses a line break in %s', (field) => {
    const result = organizationProfileSchema.safeParse({ ...profile, [field]: 'Un\nDeux' })
    expect(result.error?.issues.map(({ path }) => path)).toEqual([[field]])
  })

  it('refuses a line break in a commune or a service title', () => {
    const communes = [{ name: 'Un\nDeux', band: 'lt15' }]
    const service = { title: 'Un\nDeux', description: '', bullets: [], visible: true }

    expect(serviceAreaSchema.safeParse({ communes }).success).toBe(false)
    expect(servicesUpdateSchema.safeParse({ services: [service] }).success).toBe(false)
  })
})

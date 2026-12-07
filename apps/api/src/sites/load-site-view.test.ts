import { fileURLToPath } from 'node:url'
import { siteViewSchema } from '@etabli/shared/site'
import { beforeAll, describe, expect, it } from 'vitest'
import { LAMBERT_ORG_ID, MOREL_ORG_ID, seedTemplates, TEMPLATES } from '../../seed/seed'
import { insertOrganization } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import { InMemoryStorage } from '../../test/fakes'
import { service, siteSettings } from '../db/schema'
import { loadSiteView } from './load-site-view'

const db = getTestDb()
const photosDir = fileURLToPath(new URL('../../seed/photos', import.meta.url))

function lambert() {
  const template = TEMPLATES.find((candidate) => candidate.slug === 'menuiserie-lambert')
  if (!template) throw new Error('Missing Lambert')
  return template
}

/** Every file URL of a view. */
function urlsOf(view: Awaited<ReturnType<typeof loadSiteView>>): string[] {
  return [
    view?.settings.heroPhotoUrl,
    view?.settings.logoUrl,
    ...(view?.services.map((item) => item.photoUrl) ?? []),
    ...(view?.projects.flatMap((item) => item.photos.map((photo) => photo.url)) ?? []),
  ].filter((url) => url != null)
}

beforeAll(async () => {
  await truncateAll(db)
  await seedTemplates({ db, storage: new InMemoryStorage() }, { photosDir })
}, 60_000)

describe('loadSiteView', () => {
  it('loads a template site as the public contract', async () => {
    const view = await loadSiteView(db, 'menuiserie-lambert')

    expect(siteViewSchema.parse(view)).toEqual(view)
    expect(view?.organization).toEqual({
      slug: 'menuiserie-lambert',
      name: lambert().name,
      shortName: 'Lambert',
      trade: 'Menuiserie',
      city: 'Annecy',
    })
    expect(view?.settings.accent).toBe('cordeau')
    expect(view?.settings.heroPhotoUrl).toMatch(
      new RegExp(
        String.raw`^/api/files/public/${LAMBERT_ORG_ID}/public/site/hero-[0-9a-f]{12}\.webp$`,
      ),
    )
  })

  it('lists only the visible services, in order', async () => {
    const view = await loadSiteView(db, 'menuiserie-lambert')
    const visible = lambert().services.filter((item) => item.visible)

    expect(lambert().services.some((item) => !item.visible)).toBe(true)
    expect(view?.services.length).toBeGreaterThanOrEqual(3)
    expect(view?.services.map((item) => item.title)).toEqual(visible.map((item) => item.title))
  })

  it('lists only the published projects, in order, with their photos in order', async () => {
    const view = await loadSiteView(db, 'menuiserie-lambert')
    const published = lambert().projects.filter((item) => item.published)

    expect(lambert().projects.some((item) => !item.published)).toBe(true)
    expect(view?.projects.map((item) => item.title)).toEqual(published.map((item) => item.title))
    expect(view?.projects.map((item) => item.photos.map((photo) => photo.role))).toEqual(
      published.map((item) => item.photos.map((photo) => photo.role)),
    )
  })

  it("never shows another organization's services or files", async () => {
    const lambertView = await loadSiteView(db, 'menuiserie-lambert')
    const morelView = await loadSiteView(db, 'morel-paysage')

    expect(urlsOf(lambertView).every((url) => url.includes(`/${LAMBERT_ORG_ID}/public/`))).toBe(
      true,
    )
    expect(urlsOf(morelView).every((url) => url.includes(`/${MOREL_ORG_ID}/public/`))).toBe(true)
    const morelServices = new Set(morelView?.services.map((item) => item.id))
    expect(lambertView?.services.some((item) => morelServices.has(item.id))).toBe(false)
  })

  it('refuses requests on a template site and accepts them on a business site', async () => {
    const orgId = await insertOrganization(db, { slug: 'atelier-test' })
    await db.insert(siteSettings).values({
      organizationId: orgId,
      tagline: 'Menuiserie',
      description: 'Une menuiserie de test.',
      phone: '04 50 00 00 00',
      email: 'contact@atelier-test.example',
      address: '1 rue du Test, 74000 Annecy',
    })
    await db
      .insert(service)
      .values({ organizationId: orgId, title: 'Cuisines', description: '', position: 0 })

    const view = await loadSiteView(db, 'atelier-test')

    expect((await loadSiteView(db, 'menuiserie-lambert'))?.acceptsRequests).toBe(false)
    expect(view?.acceptsRequests).toBe(true)
    expect(view?.services.map((item) => item.title)).toEqual(['Cuisines'])
    expect(view?.settings.heroPhotoUrl).toBeNull()
    expect(view?.projects).toEqual([])
  })

  it('returns null for an unknown slug or a site without settings', async () => {
    await insertOrganization(db, { slug: 'sans-site' })

    expect(await loadSiteView(db, 'nope')).toBeNull()
    expect(await loadSiteView(db, 'sans-site')).toBeNull()
  })
})

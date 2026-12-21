import { apiErrorSchema } from '@etabli/shared/errors'
import {
  MAX_PROJECT_PHOTOS,
  MAX_PROJECTS,
  type Project,
  type ProjectCreate,
  projectSchema,
} from '@etabli/shared/project'
import { siteTag } from '@etabli/shared/revalidate'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createTestApp } from '../../../test/app'
import { createOrgWithOwner } from '../../../test/auth'
import { getTestDb, truncateAll } from '../../../test/db'
import { businessRows } from '../../../test/demo'
import { InMemoryStorage, RecordingRevalidator } from '../../../test/fakes'
import { insertSiteSettings } from '../../../test/sites'
import { png, type UploadFile, uploadForm } from '../../../test/uploads'
import { organization, project, projectPhoto } from '../../db/schema'
import { loadSiteView } from '../../sites/load-site-view'
import { publicKey } from '../../storage/keys'

const db = getTestDb()

const input: ProjectCreate = {
  title: 'Escalier en frêne',
  category: 'Escaliers',
  city: 'Talloires',
  year: 2025,
  description: 'Marches et garde-corps refaits.',
  published: true,
}

/** A fresh app with two businesses, A signed in, each with a site. */
async function setup() {
  await truncateAll(db)
  const revalidator = new RecordingRevalidator()
  const storage = new InMemoryStorage()
  const { app, deps } = await createTestApp({ revalidator, storage })
  const a = await createOrgWithOwner(deps, { slug: 'org-a', name: 'Menuiserie A' })
  const b = await createOrgWithOwner(deps, { slug: 'org-b', name: 'Paysage B' })
  await insertSiteSettings(db, a.orgId)
  await insertSiteSettings(db, b.orgId)
  const headers = { cookie: a.cookie, origin: deps.env.PUBLIC_ORIGIN }
  const send = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path = '', payload?: object) =>
    app.inject({
      method,
      url: `/api/app/projects${path}`,
      headers,
      ...(payload && { payload }),
    })
  const upload = (projectId: string, files: UploadFile[], fields?: Record<string, string>) =>
    app.inject({
      method: 'POST',
      url: `/api/app/projects/${projectId}/photos`,
      headers,
      payload: uploadForm(files, fields),
    })
  return { app, revalidator, storage, a, b, send, upload }
}

let context: Awaited<ReturnType<typeof setup>>
beforeEach(async () => {
  context = await setup()
})

/** Inserts projects of the organization in this order, and returns their ids. */
async function insertProjects(orgId: string, titles: string[]): Promise<string[]> {
  const rows = await db
    .insert(project)
    .values(titles.map((title, position) => ({ ...input, title, organizationId: orgId, position })))
    .returning({ id: project.id })
  return rows.map(({ id }) => id)
}

/** Stores a file and points a photo row of the project at it; returns the photo id. */
async function insertPhoto(
  orgId: string,
  projectId: string,
  storageKey: string,
  values: Partial<typeof projectPhoto.$inferInsert> = {},
): Promise<string> {
  await context.storage.put(storageKey, Buffer.from('x'), 'image/webp')
  const [row] = await db
    .insert(projectPhoto)
    .values({ organizationId: orgId, projectId, storageKey, position: 0, ...values })
    .returning({ id: projectPhoto.id })
  if (!row) throw new Error('insertPhoto: no row returned')
  return row.id
}

const listProjects = async (): Promise<Project[]> =>
  z.array(projectSchema).parse((await context.send('GET')).json())

describe('organization isolation', () => {
  it('answers 404 to a project of another organization, leaving it and its files whole', async () => {
    const { b, send, storage, revalidator } = context
    const [id = ''] = await insertProjects(b.orgId, ['Terrasse'])
    await insertPhoto(b.orgId, id, publicKey(b.orgId, 'projects', id, 'a.webp'))
    const before = await businessRows(db, [b.orgId])

    const responses = [
      await send('PATCH', `/${id}`, { title: 'Volé', position: 0 }),
      await send('DELETE', `/${id}`),
    ]

    for (const response of responses) {
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ error: 'not_found' })
    }
    expect(await businessRows(db, [b.orgId])).toEqual(before)
    expect(storage.files.size).toBe(1)
    expect(revalidator.calls).toEqual([])
  })

  it('answers 404 to the photos of another organization, leaving them whole', async () => {
    const { a, b, send, upload, storage, revalidator } = context
    const [own = ''] = await insertProjects(a.orgId, ['Un'])
    const [foreign = ''] = await insertProjects(b.orgId, ['Terrasse'])
    const photoId = await insertPhoto(b.orgId, foreign, publicKey(b.orgId, 'projects', 'a.webp'))
    const before = await businessRows(db, [a.orgId, b.orgId])

    const responses = [
      await upload(foreign, [{ field: 'photo', bytes: await png('red') }]),
      await send('DELETE', `/${foreign}/photos/${photoId}`),
      await send('DELETE', `/${own}/photos/${photoId}`),
    ]

    for (const response of responses) {
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ error: 'not_found' })
    }
    expect(await businessRows(db, [a.orgId, b.orgId])).toEqual(before)
    expect(storage.files.size).toBe(1)
    expect(revalidator.calls).toEqual([])
  })

  it('lists, adds, moves and deletes only within the active organization', async () => {
    const { a, b, send } = context
    await insertProjects(b.orgId, ['Terrasse', 'Clôture'])
    const [, second = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    const before = await businessRows(db, [b.orgId])

    expect((await listProjects()).map(({ title }) => title)).toEqual(['Un', 'Deux'])
    await send('POST', '', input)
    await send('PATCH', `/${second}`, { position: 0 })
    await send('DELETE', `/${second}`)

    expect(await businessRows(db, [b.orgId])).toEqual(before)
  })
})

describe('GET /api/app/projects', () => {
  it('answers 401 without a session', async () => {
    const response = await context.app.inject({ method: 'GET', url: '/api/app/projects' })

    expect(response.statusCode).toBe(401)
  })

  it('lists every project in order, with its photos in order', async () => {
    const { a, send } = context
    const [first = '', second = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    await db.update(project).set({ published: false }).where(eq(project.id, second))
    const key = (name: string) => publicKey(a.orgId, 'projects', first, name)
    const after = await insertPhoto(a.orgId, first, key('b.webp'), { position: 1, role: 'after' })
    const before = await insertPhoto(a.orgId, first, key('a.webp'), { position: 0, role: 'before' })

    const response = await send('GET')

    expect(response.statusCode).toBe(200)
    const projects = z.array(projectSchema).parse(response.json())
    expect(projects.map(({ id, published }) => [id, published])).toEqual([
      [first, true],
      [second, false],
    ])
    expect(projects[0]?.photos.map(({ id, role }) => [id, role])).toEqual([
      [before, 'before'],
      [after, 'after'],
    ])
  })
})

describe('POST /api/app/projects', () => {
  it('adds a project last, and drops the cached site', async () => {
    const { a, send, revalidator } = context
    await insertProjects(a.orgId, ['Un', 'Deux'])

    const response = await send('POST', '', input)

    expect(response.statusCode).toBe(201)
    expect(projectSchema.parse(response.json())).toMatchObject({
      ...input,
      position: 2,
      photos: [],
    })
    expect((await loadSiteView(db, 'org-a'))?.projects.at(-1)?.title).toBe(input.title)
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('gives projects added at the same time a place each', async () => {
    await Promise.all(Array.from({ length: 4 }, () => context.send('POST', '', input)))

    expect((await listProjects()).map(({ position }) => position)).toEqual([0, 1, 2, 3])
  })

  it('keeps an unpublished project off the site', async () => {
    const { send } = context

    expect((await send('POST', '', { ...input, published: false })).statusCode).toBe(201)

    expect((await loadSiteView(db, 'org-a'))?.projects).toEqual([])
    expect(await listProjects()).toHaveLength(1)
  })

  it('answers 400 to an invalid year and adds nothing', async () => {
    const response = await context.send('POST', '', { ...input, year: 1200 })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ issues: [{ path: ['year'] }] })
    expect(await listProjects()).toEqual([])
  })

  it('answers 409 past the project limit', async () => {
    const { a, send } = context
    await insertProjects(
      a.orgId,
      Array.from({ length: MAX_PROJECTS }, (_, index) => `Projet ${String(index)}`),
    )

    const response = await send('POST', '', input)

    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({ error: 'too_many_projects' })
    expect(await listProjects()).toHaveLength(MAX_PROJECTS)
  })

  it('lets only one of two projects added at the same time take the last place', async () => {
    const { a, send } = context
    await insertProjects(
      a.orgId,
      Array.from({ length: MAX_PROJECTS - 1 }, (_, index) => `Projet ${String(index)}`),
    )

    const responses = await Promise.all([send('POST', '', input), send('POST', '', input)])

    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409])
    expect(await listProjects()).toHaveLength(MAX_PROJECTS)
  })

  it('still succeeds when web is down', async () => {
    const { send, revalidator } = context
    revalidator.revalidate = () => Promise.reject(new Error('web is down'))

    expect((await send('POST', '', input)).statusCode).toBe(201)
    expect(await listProjects()).toHaveLength(1)
  })
})

describe('PATCH /api/app/projects/:id', () => {
  it('changes only the given fields', async () => {
    const { a, send, revalidator } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])

    const response = await send('PATCH', `/${id}`, { published: false })

    expect(response.statusCode).toBe(200)
    expect(projectSchema.parse(response.json())).toMatchObject({
      ...input,
      id,
      title: 'Un',
      published: false,
    })
    expect((await loadSiteView(db, 'org-a'))?.projects).toEqual([])
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('accepts an empty change', async () => {
    const { a, send } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])

    const response = await send('PATCH', `/${id}`, {})

    expect(response.statusCode).toBe(200)
    expect(projectSchema.parse(response.json()).title).toBe('Un')
  })

  it.each([
    [0, ['Trois', 'Un', 'Deux']],
    [1, ['Un', 'Trois', 'Deux']],
    // Past the end, and past what a Postgres integer holds.
    [Number.MAX_SAFE_INTEGER, ['Un', 'Deux', 'Trois']],
  ])('moves a project to position %d', async (position, expected) => {
    const { a, send } = context
    const [, , third = ''] = await insertProjects(a.orgId, ['Un', 'Deux', 'Trois'])

    const response = await send('PATCH', `/${third}`, { position })

    expect(response.statusCode).toBe(200)
    const projects = await listProjects()
    expect(projects.map(({ title }) => title)).toEqual(expected)
    expect(projects.map((item) => item.position)).toEqual([0, 1, 2])
  })
})

describe('DELETE /api/app/projects/:id', () => {
  it('deletes the project, its photos and their files, once the rows are gone', async () => {
    const { a, send, storage, revalidator } = context
    const [id = '', kept = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    await insertPhoto(a.orgId, id, publicKey(a.orgId, 'projects', id, 'a.webp'))
    const keptKey = publicKey(a.orgId, 'projects', kept, 'b.webp')
    await insertPhoto(a.orgId, kept, keptKey)
    const rowsAtDeletion: number[] = []
    const remove = storage.delete.bind(storage)
    storage.delete = async (key) => {
      rowsAtDeletion.push(await db.$count(projectPhoto, eq(projectPhoto.projectId, id)))
      await remove(key)
    }

    const response = await send('DELETE', `/${id}`)

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe('')
    expect((await listProjects()).map((item) => item.id)).toEqual([kept])
    expect(rowsAtDeletion).toEqual([0])
    expect([...storage.files.keys()]).toEqual([keptKey])
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('numbers the others again, so a move lands where the list shows it', async () => {
    const { a, send } = context
    const [first = '', second = ''] = await insertProjects(a.orgId, [
      'Un',
      'Deux',
      'Trois',
      'Quatre',
    ])

    await send('DELETE', `/${first}`)
    const afterDelete = await listProjects()
    // The place "Trois" has in the list.
    const response = await send('PATCH', `/${second}`, { position: afterDelete[1]?.position })

    expect(afterDelete.map(({ title, position }) => [title, position])).toEqual([
      ['Deux', 0],
      ['Trois', 1],
      ['Quatre', 2],
    ])
    expect(projectSchema.parse(response.json()).position).toBe(1)
    expect((await listProjects()).map(({ title }) => title)).toEqual(['Trois', 'Deux', 'Quatre'])
  })

  it('keeps a file a photo of another project still uses', async () => {
    const { a, send, storage } = context
    const [id = '', other = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    const shared = publicKey(a.orgId, 'projects', 'shared.webp')
    await insertPhoto(a.orgId, id, shared)
    await insertPhoto(a.orgId, other, shared)

    expect((await send('DELETE', `/${id}`)).statusCode).toBe(204)

    expect([...storage.files.keys()]).toEqual([shared])
  })
})

const keyOfUrl = (url = '') => url.replace('/api/files/public/', 'orgs/')

describe('POST /api/app/projects/:id/photos', () => {
  it('adds photos in order with their role, and drops the cached site', async () => {
    const { a, upload, storage, revalidator } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])

    await upload(id, [{ field: 'photo', bytes: await png('red') }], { role: 'before' })
    await upload(id, [{ field: 'photo', bytes: await png('blue') }], { role: 'after' })
    // An empty role, as a form sends "none".
    const response = await upload(id, [{ field: 'photo', bytes: await png('green') }], { role: '' })

    expect(response.statusCode).toBe(200)
    const { photos } = projectSchema.parse(response.json())
    expect(photos.map(({ role }) => role)).toEqual(['before', 'after', null])
    expect([...storage.files.keys()]).toEqual(photos.map(({ url }) => keyOfUrl(url)))
    expect(keyOfUrl(photos[0]?.url)).toContain(`orgs/${a.orgId}/public/projects/${id}/`)
    expect((await loadSiteView(db, 'org-a'))?.projects[0]?.photos).toEqual(
      photos.map(({ url, role }) => ({ url, role })),
    )
    expect(revalidator.calls).toHaveLength(3)
    expect(revalidator.calls[0]).toEqual([siteTag('org-a')])
  })

  it('gives the role to the new photo when another one holds it', async () => {
    const { a, upload } = context
    const [id = '', other = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    const bytes = await png('red')
    await upload(other, [{ field: 'photo', bytes }], { role: 'before' })
    await upload(id, [{ field: 'photo', bytes }], { role: 'before' })

    const response = await upload(id, [{ field: 'photo', bytes }], { role: 'before' })

    const { photos } = projectSchema.parse(response.json())
    expect(photos.map(({ role }) => role)).toEqual([null, 'before'])
    expect((await listProjects())[1]?.photos.map(({ role }) => role)).toEqual(['before'])
  })

  it('refuses an unknown role, a missing file and a file that is not an image', async () => {
    const { a, upload, storage, revalidator } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])
    const photo = { field: 'photo', bytes: await png('red') }

    const badRole = await upload(id, [photo], { role: 'during' })
    const noFile = await upload(id, [], { role: 'before' })
    const html = await upload(id, [{ field: 'photo', bytes: Buffer.from('<html></html>') }])

    expect(badRole.statusCode).toBe(400)
    expect(apiErrorSchema.parse(badRole.json()).issues).toEqual([
      { path: ['role'], message: 'Choisissez avant ou après.' },
    ])
    expect(noFile.statusCode).toBe(400)
    expect(apiErrorSchema.parse(noFile.json()).issues?.[0]?.path).toEqual(['photo'])
    expect(html.statusCode).toBe(415)
    expect((await listProjects())[0]?.photos).toEqual([])
    expect(storage.files.size).toBe(0)
    expect(revalidator.calls).toEqual([])
  })

  it('answers 409 past the photo limit, leaving no file behind', async () => {
    const { a, upload, storage } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])
    const key = publicKey(a.orgId, 'projects', id, 'a.webp')
    for (let position = 0; position < MAX_PROJECT_PHOTOS; position += 1) {
      await insertPhoto(a.orgId, id, key, { position })
    }

    const response = await upload(id, [{ field: 'photo', bytes: await png('red') }])

    expect(response.statusCode).toBe(409)
    expect(apiErrorSchema.parse(response.json()).error).toBe('too_many_project_photos')
    expect([...storage.files.keys()]).toEqual([key])
  })
})

describe('POST /api/app/projects/:id/photos, at its limits', () => {
  it('leaves no file behind when the organization is deleted before the write', async () => {
    const { a, upload, storage } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])
    const put = storage.put.bind(storage)
    storage.put = async (key, bytes, mime) => {
      await put(key, bytes, mime)
      await db.delete(organization).where(eq(organization.id, a.orgId))
    }

    const response = await upload(id, [{ field: 'photo', bytes: await png('red') }])

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: 'not_found' })
    expect(storage.files.size).toBe(0)
  })

  it('answers 429 past 60 uploads in 10 minutes', async () => {
    const { upload } = context

    for (let attempt = 0; attempt < 60; attempt += 1) {
      expect((await upload('nope', [])).statusCode).toBe(404)
    }

    expect((await upload('nope', [])).statusCode).toBe(429)
  })
})

describe('DELETE /api/app/projects/:id/photos/:photoId', () => {
  it('deletes the photo and its file, and returns the project', async () => {
    const { a, send, storage, revalidator } = context
    const [id = ''] = await insertProjects(a.orgId, ['Un'])
    const keptKey = publicKey(a.orgId, 'projects', id, 'b.webp')
    const removed = await insertPhoto(a.orgId, id, publicKey(a.orgId, 'projects', id, 'a.webp'))
    const kept = await insertPhoto(a.orgId, id, keptKey, { position: 1 })

    const response = await send('DELETE', `/${id}/photos/${removed}`)

    expect(response.statusCode).toBe(200)
    expect(projectSchema.parse(response.json()).photos.map((photo) => photo.id)).toEqual([kept])
    expect([...storage.files.keys()]).toEqual([keptKey])
    expect(revalidator.calls).toEqual([[siteTag('org-a')]])
  })

  it('answers 404 to a photo of another project, and keeps it', async () => {
    const { a, send, storage } = context
    const [id = '', other = ''] = await insertProjects(a.orgId, ['Un', 'Deux'])
    const photoId = await insertPhoto(a.orgId, other, publicKey(a.orgId, 'projects', 'a.webp'))

    expect((await send('DELETE', `/${id}/photos/${photoId}`)).statusCode).toBe(404)

    expect((await listProjects())[1]?.photos).toHaveLength(1)
    expect(storage.files.size).toBe(1)
  })
})

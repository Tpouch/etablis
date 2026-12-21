import { beforeEach, describe, expect, it, vi } from 'vitest'
import { insertOrganization } from '../../test/auth'
import { getTestDb, truncateAll } from '../../test/db'
import { InMemoryStorage } from '../../test/fakes'
import { insertSiteSettings } from '../../test/sites'
import { project, projectPhoto, service } from '../db/schema'
import { publicKey } from './keys'
import { deleteUnusedFiles } from './unused-files'

const db = getTestDb()
const log = { warn: vi.fn() }
let storage: InMemoryStorage
let orgId: string

beforeEach(async () => {
  await truncateAll(db)
  log.warn.mockClear()
  storage = new InMemoryStorage()
  orgId = await insertOrganization(db, { slug: 'org-a' })
})

async function store(name: string): Promise<string> {
  const key = publicKey(orgId, name)
  await storage.put(key, Buffer.from(name), 'image/webp')
  return key
}

describe('deleteUnusedFiles', () => {
  it('deletes the files no row points at, and skips missing keys', async () => {
    const key = await store('old.webp')
    const other = await store('other.webp')

    await deleteUnusedFiles({ db, storage }, orgId, [key, null], log)

    expect([...storage.files.keys()]).toEqual([other])
  })

  it('keeps a file any row still points at', async () => {
    const [logo, hero, ofService, ofProject] = [
      await store('logo.webp'),
      await store('hero.webp'),
      await store('service.webp'),
      await store('project.webp'),
    ]
    await insertSiteSettings(db, orgId, { logoKey: logo, heroPhotoKey: hero })
    await db.insert(service).values({
      organizationId: orgId,
      title: 'Cuisines',
      description: '',
      position: 0,
      photoKey: ofService,
    })
    await db.insert(project).values({
      id: 'p1',
      organizationId: orgId,
      title: 'Escalier',
      category: 'Escaliers',
      city: 'Annecy',
      year: 2025,
      description: '',
      position: 0,
    })
    await db
      .insert(projectPhoto)
      .values({ organizationId: orgId, projectId: 'p1', storageKey: ofProject, position: 0 })
    const keys = [logo, hero, ofService, ofProject]

    await deleteUnusedFiles({ db, storage }, orgId, keys, log)

    expect([...storage.files.keys()]).toEqual(keys)
  })

  it('logs a failure at warn and goes on with the next file', async () => {
    const stuck = await store('stuck.webp')
    const next = await store('next.webp')
    const remove = storage.delete.bind(storage)
    storage.delete = (key) =>
      key === stuck ? Promise.reject(new Error('disk error')) : remove(key)

    await deleteUnusedFiles({ db, storage }, orgId, [stuck, next], log)

    expect([...storage.files.keys()]).toEqual([stuck])
    expect(log.warn).toHaveBeenCalledOnce()
  })
})

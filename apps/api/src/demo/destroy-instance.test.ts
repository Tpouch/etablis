import { eq, inArray } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp } from '../../test/app'
import { getTestDb, truncateAll } from '../../test/db'
import { businessRows, seedDemoTemplates, warmUpSeed, templateSnapshot } from '../../test/demo'
import {
  type ArchivedMail,
  FakeMailArchive,
  InMemoryStorage,
  RecordingRevalidator,
} from '../../test/fakes'
import { demoInstance, member, organization, user } from '../db/schema'
import type { AppDeps } from '../deps'
import { orgPrefix } from '../storage/keys'
import { createInstance } from './create-instance'
import { destroyInstance, purgeInstance } from './destroy-instance'

const NOW = new Date('2027-06-15T12:00:00Z')
const db = getTestDb()
beforeAll(() => warmUpSeed(db), 60_000)

function mail(id: string, tag: string): ArchivedMail {
  return {
    id,
    tags: [tag],
    from: { name: 'Établi', address: 'no-reply@etabli.devgoblin.fr' },
    to: [{ name: '', address: `${tag}@demo.etabli.invalid` }],
    subject: 'Nouvelle demande',
    snippet: '',
    createdAt: NOW.toISOString(),
    html: '<p>Nouvelle demande</p>',
    text: 'Nouvelle demande',
  }
}

async function setup(overrides: Partial<AppDeps> = {}) {
  const storage = new InMemoryStorage()
  const mailArchive = new FakeMailArchive()
  const revalidator = new RecordingRevalidator()
  const { deps } = await createTestApp({
    storage,
    mailArchive,
    revalidator,
    now: () => NOW,
    ...overrides,
  })
  await seedDemoTemplates(deps)
  return { deps, storage, mailArchive, revalidator }
}

async function instanceRow(id: string) {
  const [row] = await db.select().from(demoInstance).where(eq(demoInstance.id, id))
  return row
}

const keysUnder = (storage: InMemoryStorage, prefix: string) =>
  [...storage.files.keys()].filter((key) => key.startsWith(prefix))

describe('destroyInstance', () => {
  beforeEach(async () => {
    await truncateAll(db)
  })

  it('deletes the rows, the user, the files and the mails of the instance', async () => {
    const { deps, storage, mailArchive, revalidator } = await setup()
    const created = await createInstance(deps)
    mailArchive.messages.push(mail('a', `demo-${created.key}`))
    const [owner] = await db.select().from(user).where(eq(user.email, created.userEmail))

    await destroyInstance(deps, created.instanceId)

    const rows = await businessRows(db, created.organizationIds)
    for (const [name, list] of Object.entries(rows)) expect(list, name).toEqual([])
    expect(
      await db.select().from(organization).where(inArray(organization.id, created.organizationIds)),
    ).toEqual([])
    expect(
      await db
        .select()
        .from(user)
        .where(eq(user.id, owner?.id ?? '')),
    ).toEqual([])
    expect(
      await db
        .select()
        .from(member)
        .where(eq(member.userId, owner?.id ?? '')),
    ).toEqual([])
    for (const id of created.organizationIds) expect(keysUnder(storage, orgPrefix(id))).toEqual([])
    expect(mailArchive.deleted).toEqual([`demo-${created.key}`])
    expect(mailArchive.messages).toEqual([])
    expect(revalidator.calls).toEqual([
      [`site:menuiserie-lambert--${created.key}`, `site:morel-paysage--${created.key}`],
    ])
    const [instance] = await db.select().from(demoInstance)
    expect(instance).toMatchObject({ key: created.key, userId: null, endedAt: NOW, purgedAt: NOW })
    // Saved before the rows went, read by the purge.
    expect(instance?.organizations).toEqual([
      { id: created.organizationIds[0], slug: `menuiserie-lambert--${created.key}` },
      { id: created.organizationIds[1], slug: `morel-paysage--${created.key}` },
    ])
  })

  it('does nothing the second time', async () => {
    const { deps, mailArchive, revalidator } = await setup()
    const created = await createInstance(deps)
    await destroyInstance(deps, created.instanceId)

    await destroyInstance(deps, created.instanceId)
    await destroyInstance(deps, 'no-such-instance')

    expect(mailArchive.deleted).toHaveLength(1)
    expect(revalidator.calls).toHaveLength(1)
  })

  it('leaves the templates and the other instances whole', async () => {
    const { deps, storage, mailArchive } = await setup()
    const before = await templateSnapshot(db)
    const templateFiles = keysUnder(storage, 'orgs/')
    const ended = await createInstance(deps)
    const kept = await createInstance(deps)
    const keptRows = await businessRows(db, kept.organizationIds)
    const keptFiles = kept.organizationIds.flatMap((id) => keysUnder(storage, orgPrefix(id)))
    mailArchive.messages.push(mail('kept', `demo-${kept.key}`))

    await destroyInstance(deps, ended.instanceId)

    expect(await templateSnapshot(db)).toBe(before)
    for (const key of [...templateFiles, ...keptFiles]) expect(storage.files.has(key)).toBe(true)
    expect(await businessRows(db, kept.organizationIds)).toEqual(keptRows)
    expect(mailArchive.messages.map((message) => message.id)).toEqual(['kept'])
  })

  it('ends the instance even when Mailpit fails, and finishes the purge on the next call', async () => {
    class FlakyMailArchive extends FakeMailArchive {
      failures = 1
      override async deleteByTag(tag: string): Promise<void> {
        if (this.failures-- > 0) throw new Error('Mailpit is down')
        await super.deleteByTag(tag)
      }
    }
    const mailArchive = new FlakyMailArchive()
    const { deps, storage, revalidator } = await setup({ mailArchive })
    const created = await createInstance(deps)
    mailArchive.messages.push(mail('a', `demo-${created.key}`))
    const filesOfInstance = () =>
      created.organizationIds.flatMap((id) => keysUnder(storage, orgPrefix(id)))
    expect(filesOfInstance().length).toBeGreaterThan(0)

    await expect(destroyInstance(deps, created.instanceId)).rejects.toThrow('Mailpit is down')

    // The rows and the user are gone for good: nobody can open a half-deleted workspace.
    expect(await db.$count(organization, eq(organization.demoInstanceId, created.instanceId))).toBe(
      0,
    )
    expect(await db.$count(user, eq(user.email, created.userEmail))).toBe(0)
    expect(await instanceRow(created.instanceId)).toMatchObject({ endedAt: NOW, purgedAt: null })
    expect(revalidator.calls).toHaveLength(0)
    expect(filesOfInstance()).toEqual([])
    expect(mailArchive.messages.map((message) => message.id)).toEqual(['a'])

    await destroyInstance(deps, created.instanceId)

    expect(revalidator.calls).toHaveLength(1)

    expect(mailArchive.messages).toEqual([])
    expect(mailArchive.deleted).toEqual([`demo-${created.key}`])
    expect(await instanceRow(created.instanceId)).toMatchObject({ purgedAt: NOW })
  })

  it('deletes the files and the mails even when the revalidation fails, then retries it', async () => {
    class FlakyRevalidator extends RecordingRevalidator {
      failures = 1
      override async revalidate(tags: string[]): Promise<void> {
        if (this.failures-- > 0) throw new Error('web is down')
        await super.revalidate(tags)
      }
    }
    const revalidator = new FlakyRevalidator()
    const { deps, storage, mailArchive } = await setup({ revalidator })
    const created = await createInstance(deps)
    mailArchive.messages.push(mail('a', `demo-${created.key}`))

    await expect(destroyInstance(deps, created.instanceId)).rejects.toThrow('web is down')
    expect(await instanceRow(created.instanceId)).toMatchObject({ endedAt: NOW, purgedAt: null })
    // A web app that cannot revalidate never holds back the deletion of personal data.
    expect(created.organizationIds.flatMap((id) => keysUnder(storage, orgPrefix(id)))).toEqual([])
    expect(mailArchive.messages).toEqual([])

    await purgeInstance(deps, created.instanceId)

    expect(revalidator.calls).toHaveLength(1)
    expect(await instanceRow(created.instanceId)).toMatchObject({ purgedAt: NOW })
  })

  it('never purges a running instance', async () => {
    const { deps, storage, mailArchive, revalidator } = await setup()
    const created = await createInstance(deps)
    const files = created.organizationIds.flatMap((id) => keysUnder(storage, orgPrefix(id)))

    await purgeInstance(deps, created.instanceId)

    for (const key of files) expect(storage.files.has(key)).toBe(true)
    expect(mailArchive.deleted).toEqual([])
    expect(revalidator.calls).toEqual([])
    expect(await instanceRow(created.instanceId)).toMatchObject({ endedAt: null, purgedAt: null })
  })
})

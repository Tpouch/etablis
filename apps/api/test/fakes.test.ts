import { demoMailSchema, demoMailSummarySchema } from '@etabli/shared/demo'
import { describe, expect, it } from 'vitest'
import { InvalidStorageKeyError } from '../src/adapters/local-disk-storage'
import { type ArchivedMail, FakeMailArchive, InMemoryStorage } from './fakes'

describe('InMemoryStorage', () => {
  it('copies and deletes by prefix like the disk storage', async () => {
    const storage = new InMemoryStorage()
    await storage.put('orgs/a/public/1.webp', Buffer.from('1'), 'image/webp')
    await storage.put('orgs/b/public/1.webp', Buffer.from('2'), 'image/webp')

    await storage.copyPrefix('orgs/a/', 'orgs/c/')
    await storage.deletePrefix('orgs/a/')

    expect([...storage.files.keys()].sort()).toEqual([
      'orgs/b/public/1.webp',
      'orgs/c/public/1.webp',
    ])
    expect(await storage.get('orgs/c/public/1.webp')).toEqual({
      bytes: Buffer.from('1'),
      mime: 'image/webp',
    })
  })

  it('rejects the keys the disk storage rejects', async () => {
    const storage = new InMemoryStorage()

    await expect(storage.put('orgs/a/../b/x', Buffer.from('x'), 'text/plain')).rejects.toThrow(
      InvalidStorageKeyError,
    )
    await expect(storage.deletePrefix('orgs/')).rejects.toThrow(InvalidStorageKeyError)
  })
})

describe('FakeMailArchive', () => {
  const mail = (id: string, tag: string): ArchivedMail => ({
    id,
    from: { name: 'Menuiserie Lambert', address: 'no-reply@etabli.devgoblin.fr' },
    to: [{ name: '', address: `${tag}@demo.etabli.invalid` }],
    subject: 'Votre demande',
    snippet: 'Bonjour',
    createdAt: '2026-12-07T10:00:00.000Z',
    html: '<p>Bonjour</p>',
    text: 'Bonjour',
    tags: [tag],
  })

  it('only exposes the messages of the requested tag', async () => {
    const archive = new FakeMailArchive()
    archive.messages.push(mail('1', 'demo-aaaaaa'), mail('2', 'demo-bbbbbb'))

    const list = await archive.list('demo-aaaaaa')
    expect(list.map(({ id }) => id)).toEqual(['1'])
    expect(demoMailSummarySchema.array().parse(list)).toEqual(list)
    expect(await archive.get('demo-aaaaaa', '2')).toBeNull()
    const full = await archive.get('demo-bbbbbb', '2')
    expect(full?.html).toBe('<p>Bonjour</p>')
    expect(full).not.toHaveProperty('tags')
    expect(demoMailSchema.parse(full)).toEqual(full)
  })

  it('records and applies deletions by tag', async () => {
    const archive = new FakeMailArchive()
    archive.messages.push(mail('1', 'demo-aaaaaa'), mail('2', 'demo-bbbbbb'))

    await archive.deleteByTag('demo-aaaaaa')

    expect(archive.deleted).toEqual(['demo-aaaaaa'])
    expect(archive.messages.map(({ id }) => id)).toEqual(['2'])
  })
})

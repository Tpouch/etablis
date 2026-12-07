import { formatReference } from '@etabli/shared/reference'
import type { Db } from '../src/db/client'
import { quoteRequest, quoteRequestPhoto, quoteRequestStatusHistory } from '../src/db/schema'
import type { Storage } from '../src/deps'
import { privateKey } from '../src/storage/keys'

let sequence = 0

/**
 * Inserts a quote request with its creation history row (`null → status`), as the public form
 * does, and returns its id. Each call gets a new reference unless one is given.
 */
export async function insertRequest(
  db: Db,
  organizationId: string,
  values: Partial<typeof quoteRequest.$inferInsert> = {},
): Promise<string> {
  sequence += 1
  const createdAt = values.createdAt ?? new Date()
  const [row] = await db
    .insert(quoteRequest)
    .values({
      organizationId,
      reference: formatReference(2026, sequence),
      workType: 'Dressings et placards',
      description: 'Dressing sur mesure sous une pente de toit.',
      commune: 'Annecy',
      budget: '5k_10k',
      timeframe: 'within_3_months',
      name: 'Claire Martin',
      email: 'claire.martin@mail.example',
      phone: '06 39 98 12 34',
      contactPreference: 'phone',
      consentAt: createdAt,
      createdAt,
      ...values,
    })
    .returning({ id: quoteRequest.id, status: quoteRequest.status })
  if (!row) throw new Error('insertRequest: no row returned')
  await db.insert(quoteRequestStatusHistory).values({
    organizationId,
    quoteRequestId: row.id,
    previousStatus: null,
    newStatus: row.status,
    createdAt,
  })
  return row.id
}

/** Stores `bytes` as a private photo of the request and returns the photo id. */
export async function insertRequestPhoto(
  deps: { db: Db; storage: Storage },
  organizationId: string,
  quoteRequestId: string,
  bytes: Buffer,
): Promise<string> {
  const storageKey = privateKey(
    organizationId,
    'requests',
    quoteRequestId,
    `${crypto.randomUUID()}.webp`,
  )
  await deps.storage.put(storageKey, bytes, 'image/webp')
  const [row] = await deps.db
    .insert(quoteRequestPhoto)
    .values({
      organizationId,
      quoteRequestId,
      storageKey,
      sizeBytes: bytes.length,
      mime: 'image/webp',
    })
    .returning({ id: quoteRequestPhoto.id })
  if (!row) throw new Error('insertRequestPhoto: no row returned')
  return row.id
}

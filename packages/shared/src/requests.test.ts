import { describe, expect, it } from 'vitest'

import {
  REQUESTS_PAGE_SIZE,
  type RequestDetail,
  type RequestListItem,
  noteCreateSchema,
  requestDetailSchema,
  requestListQuerySchema,
  requestListSchema,
  statusChangeSchema,
} from './requests'

const item: RequestListItem = {
  id: 'req-1',
  reference: 'DEV-2026-0142',
  workType: 'Agencement et dressing',
  commune: 'Seynod',
  name: 'Claire Martin',
  status: 'new',
  createdAt: '2026-12-07T09:28:00.000Z',
  unread: true,
  photoCount: 2,
}

const detail: RequestDetail = {
  ...item,
  description: 'Dressing sur mesure, chambre parentale.',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  timeframeDependsOnOtherWork: false,
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  consentAt: '2026-12-07T09:28:00.000Z',
  photos: [{ id: 'pho-1', url: '/api/app/requests/req-1/photos/pho-1' }],
  notes: [
    {
      id: 'note-1',
      authorName: 'Julien Lambert',
      content: 'Rappeler jeudi.',
      createdAt: '2026-12-07T10:00:00.000Z',
    },
  ],
  history: [
    {
      id: 'his-1',
      previousStatus: null,
      newStatus: 'new',
      authorName: null,
      createdAt: '2026-12-07T09:28:00.000Z',
    },
  ],
}

describe('requestListQuerySchema', () => {
  it('defaults to the first page', () => {
    expect(requestListQuerySchema.parse({})).toEqual({ page: 1 })
  })

  it('reads a query string', () => {
    expect(requestListQuerySchema.parse({ status: 'won', q: ' DEV-2026 ', page: '3' })).toEqual({
      status: 'won',
      q: 'DEV-2026',
      page: 3,
    })
  })

  it.each(['0', '-1', '1.5', 'abc'])('rejects the page %j in French', (page) => {
    const result = requestListQuerySchema.safeParse({ page })
    expect(result.error?.issues[0]?.message).toBe('Numéro de page invalide.')
  })

  it('rejects an unknown status', () => {
    expect(requestListQuerySchema.safeParse({ status: 'archived' }).success).toBe(false)
  })

  it('caps the search at 80 characters', () => {
    expect(requestListQuerySchema.safeParse({ q: 'a'.repeat(81) }).success).toBe(false)
  })

  it('pages by 20', () => {
    expect(REQUESTS_PAGE_SIZE).toBe(20)
  })
})

describe('requestListSchema', () => {
  it('parses a page with counts for every status', () => {
    const list = {
      items: [item],
      total: 1,
      countsByStatus: { new: 1, in_progress: 0, quote_sent: 0, won: 0, lost: 0 },
      unreadCount: 1,
    }
    expect(requestListSchema.parse(list)).toEqual(list)
  })

  it('requires a count for every status', () => {
    const list = { items: [], total: 0, countsByStatus: { new: 0 }, unreadCount: 0 }
    expect(requestListSchema.safeParse(list).success).toBe(false)
  })

  it('rejects a date that is not ISO 8601', () => {
    const list = {
      items: [{ ...item, createdAt: '07/12/2026' }],
      total: 1,
      countsByStatus: { new: 1, in_progress: 0, quote_sent: 0, won: 0, lost: 0 },
      unreadCount: 1,
    }
    expect(requestListSchema.safeParse(list).success).toBe(false)
  })
})

describe('requestDetailSchema', () => {
  it('parses a request with its photos, notes and history', () => {
    expect(requestDetailSchema.parse(detail)).toEqual(detail)
  })

  it('keeps a note whose author was deleted', () => {
    const notes = [{ ...detail.notes[0], authorName: null }]
    expect(requestDetailSchema.parse({ ...detail, notes }).notes).toEqual(notes)
  })
})

describe('statusChangeSchema', () => {
  it('accepts a status', () => {
    expect(statusChangeSchema.parse({ status: 'in_progress' })).toEqual({ status: 'in_progress' })
  })

  it('rejects an unknown status in French', () => {
    const result = statusChangeSchema.safeParse({ status: 'archived' })
    expect(result.error?.issues[0]?.message).toBe('Statut inconnu.')
  })
})

describe('noteCreateSchema', () => {
  it('trims the note', () => {
    expect(noteCreateSchema.parse({ content: ' Rappeler jeudi. ' })).toEqual({
      content: 'Rappeler jeudi.',
    })
  })

  it('rejects an empty note in French', () => {
    const result = noteCreateSchema.safeParse({ content: '  ' })
    expect(result.error?.issues[0]?.message).toBe("Écrivez une note avant de l'ajouter.")
  })

  it('rejects a note longer than 2000 characters', () => {
    expect(noteCreateSchema.safeParse({ content: 'a'.repeat(2001) }).success).toBe(false)
  })
})

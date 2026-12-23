import { describe, expect, it } from 'vitest'

import { dashboardSchema } from './dashboard'
import { QUOTE_STATUSES } from './enums'
import {
  dashboardFixture,
  requestDetailFixture,
  requestListFixture,
  siteViewFixture,
} from './fixtures'
import { requestDetailSchema, requestListSchema } from './requests'
import { siteSettingsUpdateSchema, siteViewSchema } from './site'

describe('siteViewFixture', () => {
  it('parses', () => {
    expect(siteViewSchema.parse(siteViewFixture)).toEqual(siteViewFixture)
  })

  it('is Lambert, accent cordeau, with 3 services and 3 projects', () => {
    expect(siteViewFixture.organization.slug).toBe('menuiserie-lambert')
    expect(siteViewFixture.settings.accent).toBe('cordeau')
    expect(siteViewFixture.services).toHaveLength(3)
    expect(siteViewFixture.projects).toHaveLength(3)
  })

  it('has exactly one before/after project', () => {
    const beforeAfter = siteViewFixture.projects.filter((project) => {
      const roles = project.photos.map((photo) => photo.role)
      return roles.includes('before') && roles.includes('after')
    })
    expect(beforeAfter).toHaveLength(1)
  })

  it('has settings and a profile a business could save', () => {
    const { settings, organization } = siteViewFixture
    expect(siteSettingsUpdateSchema.safeParse({ ...settings, profile: organization }).success).toBe(
      true,
    )
  })
})

describe('requestListFixture', () => {
  it('parses', () => {
    expect(requestListSchema.parse(requestListFixture)).toEqual(requestListFixture)
  })

  it('has consistent counts covering every status', () => {
    const { items, total, countsByStatus, unreadCount } = requestListFixture
    expect(total).toBe(items.length)
    expect(unreadCount).toBe(items.filter((item) => item.unread).length)
    for (const status of QUOTE_STATUSES) {
      const count = items.filter((item) => item.status === status).length
      expect(count).toBeGreaterThan(0)
      expect(countsByStatus[status]).toBe(count)
    }
  })

  it('is ordered newest first', () => {
    const dates = requestListFixture.items.map((item) => item.createdAt)
    expect(dates).toEqual([...dates].sort().reverse())
  })
})

describe('requestDetailFixture', () => {
  it('parses', () => {
    expect(requestDetailSchema.parse(requestDetailFixture)).toEqual(requestDetailFixture)
  })

  it('has a note without an author, like one whose author was deleted', () => {
    expect(requestDetailFixture.notes.some((note) => note.authorName === null)).toBe(true)
  })

  it('extends the first request of the list', () => {
    expect(requestDetailFixture).toMatchObject(requestListFixture.items[0] ?? {})
  })
})

describe('dashboardFixture', () => {
  it('parses', () => {
    expect(dashboardSchema.parse(dashboardFixture)).toEqual(dashboardFixture)
  })

  it('matches the request list', () => {
    const { countsByStatus, items } = requestListFixture
    expect(dashboardFixture.countsByStatus).toEqual(countsByStatus)
    expect(dashboardFixture.conversionRate).toBe(
      countsByStatus.won / (countsByStatus.won + countsByStatus.lost),
    )
    expect(dashboardFixture.recent).toEqual(items.slice(0, 5))
  })
})

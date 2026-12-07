import { describe, expect, it } from 'vitest'

import { type Dashboard, dashboardQuerySchema, dashboardSchema } from './dashboard'
import type { RequestListItem } from './requests'

function item(id: string): RequestListItem {
  return {
    id,
    reference: `DEV-2026-${id}`,
    workType: 'Cuisines',
    commune: 'Annecy',
    name: 'Claire Martin',
    status: 'new',
    createdAt: '2026-12-07T09:28:00.000Z',
    unread: false,
    photoCount: 0,
  }
}

const dashboard: Dashboard = {
  range: '30d',
  countsByStatus: { new: 2, in_progress: 0, quote_sent: 0, won: 3, lost: 1 },
  conversionRate: 0.75,
  recent: ['0005', '0004', '0003', '0002', '0001'].map(item),
}

describe('dashboardQuerySchema', () => {
  it('defaults to 30 days', () => {
    expect(dashboardQuerySchema.parse({})).toEqual({ range: '30d' })
  })

  it('accepts 90 days', () => {
    expect(dashboardQuerySchema.parse({ range: '90d' })).toEqual({ range: '90d' })
  })

  it('rejects another range in French', () => {
    const result = dashboardQuerySchema.safeParse({ range: '7d' })
    expect(result.error?.issues[0]?.message).toBe('Période inconnue.')
  })
})

describe('dashboardSchema', () => {
  it('parses a dashboard', () => {
    expect(dashboardSchema.parse(dashboard)).toEqual(dashboard)
  })

  it('leaves the totals to the status counts', () => {
    const parsed = dashboardSchema.parse({ ...dashboard, received: 6, won: 3 })
    expect(parsed).not.toHaveProperty('received')
    expect(parsed).not.toHaveProperty('won')
  })

  it('accepts no conversion rate when nothing is won or lost yet', () => {
    expect(dashboardSchema.safeParse({ ...dashboard, conversionRate: null }).success).toBe(true)
  })

  it('keeps the conversion rate between 0 and 1', () => {
    expect(dashboardSchema.safeParse({ ...dashboard, conversionRate: 75 }).success).toBe(false)
  })

  it('lists 5 recent requests at most', () => {
    const recent = [...dashboard.recent, item('0000')]
    expect(dashboardSchema.safeParse({ ...dashboard, recent }).success).toBe(false)
  })
})

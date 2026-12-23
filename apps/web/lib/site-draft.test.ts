import { describe, expect, it } from 'vitest'

import { siteEditFixture } from '../components/workspace/test-site'
import { siteUpdateSchema, toDraft, toUpdate } from './site-draft'

const draft = toDraft(siteEditFixture)

describe('site draft', () => {
  it('starts from a site the API accepts back, without its files', () => {
    expect(siteUpdateSchema.safeParse(draft).success).toBe(true)
    expect(Object.keys(draft)).not.toContain('logoUrl')
  })

  it('leaves out the blank lines among the bullets', () => {
    const services = draft.services.map((service) => ({
      ...service,
      bullets: ['Plans', ' ', 'Pose', ''],
    }))

    expect(toUpdate({ ...draft, services }).services[0]?.bullets).toEqual(['Plans', 'Pose'])
  })
})

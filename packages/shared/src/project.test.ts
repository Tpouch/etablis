import { describe, expect, it } from 'vitest'

import { publicFileUrl } from './files'

import {
  type Project,
  type ProjectCreate,
  projectCreateSchema,
  projectSchema,
  projectUpdateSchema,
} from './project'

const create: ProjectCreate = {
  title: 'Escalier rénové en frêne',
  category: 'Escaliers',
  city: 'Talloires',
  year: 2025,
  description: 'Marches et garde-corps refaits en frêne massif.',
  published: true,
}

const project: Project = {
  ...create,
  id: 'prj-1',
  position: 0,
  photos: [
    { id: 'pho-1', url: publicFileUrl('org-1', 'before.webp'), role: 'before' },
    { id: 'pho-2', url: publicFileUrl('org-1', 'after.webp'), role: 'after' },
    { id: 'pho-3', url: publicFileUrl('org-1', 'detail.webp'), role: null },
  ],
}

describe('projectSchema', () => {
  it('parses a project with its photos', () => {
    expect(projectSchema.parse(project)).toEqual(project)
  })
})

describe('projectCreateSchema', () => {
  it('accepts a new project', () => {
    expect(projectCreateSchema.parse(create)).toEqual(create)
  })

  it('allows an empty description', () => {
    expect(projectCreateSchema.safeParse({ ...create, description: '' }).success).toBe(true)
  })

  it.each([1899, 2101, 2025.5])('rejects the year %d in French', (year) => {
    const result = projectCreateSchema.safeParse({ ...create, year })
    expect(result.error?.issues[0]?.message).toBe('Indiquez une année valide, par exemple 2025.')
  })

  it('requires a title', () => {
    const result = projectCreateSchema.safeParse({ ...create, title: '' })
    expect(result.error?.issues[0]?.message).toBe('Saisissez au moins 2 caractères.')
  })

  it('requires the published flag', () => {
    const result = projectCreateSchema.safeParse({ ...create, published: undefined })
    expect(result.success).toBe(false)
  })
})

describe('projectUpdateSchema', () => {
  it('accepts any subset of fields and adds none', () => {
    expect(projectUpdateSchema.parse({})).toEqual({})
    expect(projectUpdateSchema.parse({ published: false })).toEqual({ published: false })
  })

  it('moves a project to another position', () => {
    expect(projectUpdateSchema.parse({ position: 2 })).toEqual({ position: 2 })
  })

  it.each([-1, 1.5])('rejects the position %d', (position) => {
    expect(projectUpdateSchema.safeParse({ position }).success).toBe(false)
  })

  it('does not set a position on creation', () => {
    expect(projectCreateSchema.parse({ ...create, position: 3 })).not.toHaveProperty('position')
  })

  it('still validates the fields it gets', () => {
    expect(projectUpdateSchema.safeParse({ year: 1800 }).success).toBe(false)
  })
})

describe('single-line fields', () => {
  it.each(['title', 'category', 'city'])('refuses a line break in %s', (field) => {
    const result = projectCreateSchema.safeParse({ ...create, [field]: 'Un\nDeux' })
    expect(result.error?.issues.map(({ path }) => path)).toEqual([[field]])
  })

  it('accepts a line break in the description', () => {
    expect(projectCreateSchema.safeParse({ ...create, description: 'Un\nDeux' }).success).toBe(true)
  })
})

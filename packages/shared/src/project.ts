import { z } from 'zod'

import { photoRoleSchema } from './enums'
import { singleLineField, textField } from './fields'
import { publicFileUrlSchema } from './files'

const INVALID_YEAR = 'Indiquez une année valide, par exemple 2025.'

/** No defaults here: a default would let a partial update silently reset a field. */
export const projectCreateSchema = z.object({
  title: singleLineField(2, 120),
  category: singleLineField(2, 60),
  city: singleLineField(2, 80),
  year: z
    .int({ error: INVALID_YEAR })
    .min(1900, { error: INVALID_YEAR })
    .max(2100, { error: INVALID_YEAR }),
  description: textField(0, 2000),
  published: z.boolean(),
})
export type ProjectCreate = z.infer<typeof projectCreateSchema>

const INVALID_POSITION = 'Position invalide.'

/** Display order, from 0. A new project goes last; an update can move it. */
const positionSchema = z.int({ error: INVALID_POSITION }).min(0, { error: INVALID_POSITION })

export const projectUpdateSchema = projectCreateSchema.partial().extend({
  position: positionSchema.optional(),
})
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>

/** A project as the workspace sees it, published or not. */
export const projectSchema = projectCreateSchema.extend({
  id: z.string(),
  position: positionSchema,
  photos: z.array(
    z.object({
      id: z.string(),
      url: publicFileUrlSchema,
      role: photoRoleSchema.nullable(),
    }),
  ),
})
export type Project = z.infer<typeof projectSchema>

/** The most projects a business may have. */
export const MAX_PROJECTS = 50

/** The most photos a project may have. */
export const MAX_PROJECT_PHOTOS = 10

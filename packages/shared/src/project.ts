import { z } from 'zod'

import { photoRoleSchema } from './enums'
import { textField } from './fields'

const INVALID_YEAR = 'Indiquez une année valide, par exemple 2025.'

/** No defaults here: a default would let a partial update silently reset a field. */
export const projectCreateSchema = z.object({
  title: textField(2, 120),
  category: textField(2, 60),
  city: textField(2, 80),
  year: z
    .int({ error: INVALID_YEAR })
    .min(1900, { error: INVALID_YEAR })
    .max(2100, { error: INVALID_YEAR }),
  description: textField(0, 2000),
  published: z.boolean(),
})
export type ProjectCreate = z.infer<typeof projectCreateSchema>

export const projectUpdateSchema = projectCreateSchema.partial()
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>

/** A project as the workspace sees it, published or not. */
export const projectSchema = projectCreateSchema.extend({
  id: z.string(),
  position: z.int().min(0),
  photos: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      role: photoRoleSchema.nullable(),
    }),
  ),
})
export type Project = z.infer<typeof projectSchema>

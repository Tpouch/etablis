'use server'

import {
  type Project,
  type ProjectCreate,
  projectCreateSchema,
  projectSchema,
} from '@etabli/shared/project'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { PROJECTS_PATH, projectPath } from '../../../../components/workspace/nav'
import { FAILED, otherBusinessError, workspaceWrite } from '../../../../lib/workspace-write'
import type { WriteResult } from '../../../../lib/write-result'

const apiPath = (projectId: string) => `/api/app/projects/${encodeURIComponent(projectId)}`

/** Creates a project, then opens it: its photos can be added from there. */
export async function createProject(
  organizationId: string,
  project: ProjectCreate,
): Promise<WriteResult<Project>> {
  const valid = projectCreateSchema.safeParse(project)
  if (!valid.success) return { error: valid.error.issues[0]?.message ?? FAILED }
  // The other writes name a project, which the API only finds in the active business.
  const refusal = await otherBusinessError(organizationId)
  if (refusal !== null) return { error: refusal }
  const created = await workspaceWrite('POST', '/api/app/projects', valid.data, projectSchema)
  if (created.error !== null) return created
  redirect(projectPath(created.data.id))
}

export async function updateProject(
  projectId: string,
  project: ProjectCreate,
): Promise<WriteResult<Project>> {
  const valid = projectCreateSchema.safeParse(project)
  if (!valid.success) return { error: valid.error.issues[0]?.message ?? FAILED }
  return workspaceWrite('PATCH', apiPath(projectId), valid.data, projectSchema)
}

/** Deletes a project and its photos, then goes back to the list. */
export async function deleteProject(projectId: string): Promise<WriteResult> {
  const deleted = await workspaceWrite('DELETE', apiPath(projectId), undefined, z.undefined())
  if (deleted.error !== null) return deleted
  redirect(PROJECTS_PATH)
}

export async function removeProjectPhoto(
  projectId: string,
  photoId: string,
): Promise<WriteResult<Project>> {
  const path = `${apiPath(projectId)}/photos/${encodeURIComponent(photoId)}`
  return workspaceWrite('DELETE', path, undefined, projectSchema)
}

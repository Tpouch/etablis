import { fileURLToPath } from 'node:url'
import { inArray } from 'drizzle-orm'
import { LAMBERT_ORG_ID, MOREL_ORG_ID, seedTemplates } from '../seed/seed'
import type { Db } from '../src/db/client'
import {
  organization,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestNote,
  quoteRequestPhoto,
  quoteRequestStatusHistory,
  service,
  siteSettings,
} from '../src/db/schema'
import type { AppDeps } from '../src/deps'
import { InMemoryStorage } from './fakes'

export const TEMPLATE_ORG_IDS = [LAMBERT_ORG_ID, MOREL_ORG_ID]

/** Every table holding a business's data, keyed by `organization_id`. */
export const BUSINESS_TABLES = {
  siteSettings,
  service,
  project,
  projectPhoto,
  quoteRequest,
  quoteRequestPhoto,
  quoteRequestNote,
  quoteRequestStatusHistory,
}
export type BusinessTable = keyof typeof BUSINESS_TABLES

/** Seeds the template businesses that demo instances copy. */
export function seedDemoTemplates(deps: Pick<AppDeps, 'db' | 'storage'>): Promise<void> {
  const photosDir = fileURLToPath(new URL('../seed/photos', import.meta.url))
  return seedTemplates(deps, { photosDir })
}

/**
 * Seeds once, for its side effect: the seed processes its photos once per worker, which takes
 * longer than a test may. Run it in `beforeAll`, with a long timeout.
 */
export async function warmUpSeed(db: Db): Promise<void> {
  await seedDemoTemplates({ db, storage: new InMemoryStorage() })
}

/** The rows of these organizations in every business table. */
export async function businessRows(
  db: Db,
  orgIds: string[],
): Promise<Record<BusinessTable, Record<string, unknown>[]>> {
  const rows = {} as Record<BusinessTable, Record<string, unknown>[]>
  for (const [name, table] of Object.entries(BUSINESS_TABLES)) {
    rows[name as BusinessTable] = await db
      .select()
      .from(table)
      .where(inArray(table.organizationId, orgIds))
  }
  return rows
}

/** The template organizations and all their rows, serialized to compare before and after. */
export async function templateSnapshot(db: Db): Promise<string> {
  const orgs = await db
    .select()
    .from(organization)
    .where(inArray(organization.id, TEMPLATE_ORG_IDS))
  const rows = await businessRows(db, TEMPLATE_ORG_IDS)
  const sorted = Object.fromEntries(
    Object.entries(rows).map(([name, list]) => [
      name,
      list.map((row) => JSON.stringify(row)).sort((a, b) => a.localeCompare(b)),
    ]),
  )
  return JSON.stringify({ orgs, sorted })
}

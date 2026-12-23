import type { Db } from '../src/db/client'
import { siteSettings } from '../src/db/schema'

/** Inserts the site settings an organization needs to have a showcase site. */
export async function insertSiteSettings(
  db: Db,
  organizationId: string,
  values: Partial<typeof siteSettings.$inferInsert> = {},
): Promise<void> {
  await db.insert(siteSettings).values({
    organizationId,
    tagline: 'Menuiserie',
    description: 'Une menuiserie de test.',
    phone: '04 50 00 00 00',
    email: 'contact@atelier.example',
    address: '1 rue du Test, 74000 Annecy',
    ...values,
  })
}

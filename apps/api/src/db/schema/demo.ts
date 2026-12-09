import { relations, sql } from 'drizzle-orm'
import { index, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { user } from './auth'

export interface DemoInstanceOrganization {
  id: string
  slug: string
}

/**
 * One ephemeral demo, owning the organizations copied from the templates
 * (`organization.demo_instance_id`, deleted with the instance by a key that
 * drizzle/0000_initial.sql adds). It has no organization_id of its own.
 *
 * The row outlives its user and organizations: ending an instance deletes them
 * and sets `ended_at`, then purging its files, mails and cached pages sets
 * `purged_at`. The key stays known, and both steps are idempotent.
 */
export const demoInstance = pgTable(
  'demo_instance',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    key: text('key').notNull().unique(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    leftAt: timestamp('left_at', { withTimezone: true }),
    /** The last workspace or demo request, to end instances left idle (updated at most once a minute). */
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /**
     * The organizations the instance copied, saved when it ends, just before their rows are
     * deleted: their files and cached pages can still be purged afterwards.
     */
    organizations: jsonb('organizations')
      .$type<DemoInstanceOrganization[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    /** When the files, mails and cached pages of an ended instance were all deleted. */
    purgedAt: timestamp('purged_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('demo_instance_user_idx').on(t.userId)],
)

export const demoInstanceRelations = relations(demoInstance, ({ one }) => ({
  user: one(user, { fields: [demoInstance.userId], references: [user.id] }),
}))

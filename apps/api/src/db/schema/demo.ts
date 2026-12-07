import { relations } from 'drizzle-orm'
import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { user } from './auth'

/**
 * One ephemeral demo, owning the organizations copied from the templates
 * (`organization.demo_instance_id`, deleted with the instance by a key that
 * drizzle/0000_initial.sql adds). It has no organization_id of its own.
 *
 * The row outlives its user and organizations: destroying an instance deletes
 * them, then sets `ended_at`, so the key stays known and destroy is idempotent.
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
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('demo_instance_user_idx').on(t.userId)],
)

export const demoInstanceRelations = relations(demoInstance, ({ one }) => ({
  user: one(user, { fields: [demoInstance.userId], references: [user.id] }),
}))

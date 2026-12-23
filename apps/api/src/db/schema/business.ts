import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  type PgColumn,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import {
  ACCENTS,
  BUDGETS,
  CONTACT_PREFERENCES,
  PHOTO_ROLES,
  QUOTE_STATUSES,
  TIMEFRAMES,
} from '@etabli/shared/enums'
import type { ServiceArea } from '@etabli/shared/site'
import { organization, user } from './auth'

export const quoteStatus = pgEnum('quote_status', QUOTE_STATUSES)
export const budget = pgEnum('budget', BUDGETS)
export const timeframe = pgEnum('timeframe', TIMEFRAMES)
export const accent = pgEnum('accent', ACCENTS)
export const photoRole = pgEnum('photo_role', PHOTO_ROLES)
export const contactPreference = pgEnum('contact_preference', CONTACT_PREFERENCES)

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

const organizationId = () =>
  text('organization_id')
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' })

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

/**
 * A storage key lives under its own organization's prefix, `orgs/<organization_id>/`, so a row can
 * never point at another business's file. A copied row must get its key rewritten.
 * `starts_with`, not `LIKE`: an `_` or `%` in an id would be a wildcard. Only the prefix is checked
 * here: the rest of the key (`public|private`, no `..`) is enforced by the storage adapters.
 */
const keyInOrganization = (name: string, key: PgColumn, organizationId: PgColumn) =>
  check(name, sql`${key} IS NULL OR starts_with(${key}, 'orgs/' || ${organizationId} || '/')`)

export const siteSettings = pgTable(
  'site_settings',
  {
    organizationId: organizationId().primaryKey(),
    tagline: text('tagline').notNull(),
    description: text('description').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    address: text('address').notNull(),
    accent: accent('accent').notNull().default('cordeau'),
    logoKey: text('logo_key'),
    heroPhotoKey: text('hero_photo_key'),
    serviceArea: jsonb('service_area')
      .$type<ServiceArea>()
      .notNull()
      .default(sql`'{"communes":[]}'::jsonb`),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    keyInOrganization('site_settings_logo_key_check', t.logoKey, t.organizationId),
    keyInOrganization('site_settings_hero_photo_key_check', t.heroPhotoKey, t.organizationId),
  ],
)

export const service = pgTable(
  'service',
  {
    id: id(),
    organizationId: organizationId(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    bullets: text('bullets')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    photoKey: text('photo_key'),
    position: integer('position').notNull(),
    visible: boolean('visible').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [
    index('service_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    unique('service_organization_id_key').on(t.organizationId, t.id),
    keyInOrganization('service_photo_key_check', t.photoKey, t.organizationId),
  ],
)

export const project = pgTable(
  'project',
  {
    id: id(),
    organizationId: organizationId(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    city: text('city').notNull(),
    year: integer('year').notNull(),
    description: text('description').notNull(),
    published: boolean('published').notNull().default(false),
    position: integer('position').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('project_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    unique('project_organization_id_key').on(t.organizationId, t.id),
  ],
)

export const projectPhoto = pgTable(
  'project_photo',
  {
    id: id(),
    organizationId: organizationId(),
    projectId: text('project_id').notNull(),
    storageKey: text('storage_key').notNull(),
    position: integer('position').notNull(),
    role: photoRole('role'),
    createdAt: createdAt(),
  },
  (t) => [
    index('project_photo_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    index('project_photo_project_idx').on(t.projectId),
    foreignKey({
      name: 'project_photo_project_fk',
      columns: [t.organizationId, t.projectId],
      foreignColumns: [project.organizationId, project.id],
    }).onDelete('cascade'),
    keyInOrganization('project_photo_storage_key_check', t.storageKey, t.organizationId),
  ],
)

export const quoteRequest = pgTable(
  'quote_request',
  {
    id: id(),
    organizationId: organizationId(),
    reference: text('reference').notNull(),
    // References service (organization_id, id) with ON DELETE SET NULL (service_id),
    // which Drizzle cannot express: the key is added by drizzle/0000_initial.sql.
    serviceId: text('service_id'),
    workType: text('work_type').notNull(),
    description: text('description').notNull(),
    commune: text('commune').notNull(),
    budget: budget('budget').notNull(),
    timeframe: timeframe('timeframe').notNull(),
    timeframeDepends: boolean('timeframe_depends').notNull().default(false),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull(),
    contactPreference: contactPreference('contact_preference').notNull(),
    status: quoteStatus('status').notNull().default('new'),
    /** Chosen by the form for one sending, so that a retry is not recorded twice. */
    submissionId: text('submission_id'),
    consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('quote_request_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    uniqueIndex('quote_request_organization_reference_idx').on(t.organizationId, t.reference),
    unique('quote_request_organization_id_key').on(t.organizationId, t.id),
    uniqueIndex('quote_request_submission_idx').on(t.organizationId, t.submissionId),
    index('quote_request_service_idx').on(t.serviceId),
  ],
)

/** Key from a child row to its quote request, within the same organization. */
const quoteRequestKey = (name: string, t: { organizationId: PgColumn; quoteRequestId: PgColumn }) =>
  foreignKey({
    name,
    columns: [t.organizationId, t.quoteRequestId],
    foreignColumns: [quoteRequest.organizationId, quoteRequest.id],
  }).onDelete('cascade')

export const quoteRequestPhoto = pgTable(
  'quote_request_photo',
  {
    id: id(),
    organizationId: organizationId(),
    quoteRequestId: text('quote_request_id').notNull(),
    storageKey: text('storage_key').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    mime: text('mime').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('quote_request_photo_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    index('quote_request_photo_request_idx').on(t.quoteRequestId),
    quoteRequestKey('quote_request_photo_quote_request_fk', t),
    keyInOrganization('quote_request_photo_storage_key_check', t.storageKey, t.organizationId),
  ],
)

export const quoteRequestNote = pgTable(
  'quote_request_note',
  {
    id: id(),
    organizationId: organizationId(),
    quoteRequestId: text('quote_request_id').notNull(),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    content: text('content').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('quote_request_note_organization_created_idx').on(t.organizationId, t.createdAt.desc()),
    index('quote_request_note_request_idx').on(t.quoteRequestId),
    quoteRequestKey('quote_request_note_quote_request_fk', t),
  ],
)

export const quoteRequestStatusHistory = pgTable(
  'quote_request_status_history',
  {
    id: id(),
    organizationId: organizationId(),
    quoteRequestId: text('quote_request_id').notNull(),
    previousStatus: quoteStatus('previous_status'),
    newStatus: quoteStatus('new_status').notNull(),
    authorId: text('author_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('quote_request_status_history_organization_created_idx').on(
      t.organizationId,
      t.createdAt.desc(),
    ),
    index('quote_request_status_history_request_idx').on(t.quoteRequestId),
    quoteRequestKey('quote_request_status_history_quote_request_fk', t),
  ],
)

export const siteSettingsRelations = relations(siteSettings, ({ one }) => ({
  organization: one(organization, {
    fields: [siteSettings.organizationId],
    references: [organization.id],
  }),
}))

export const serviceRelations = relations(service, ({ one }) => ({
  organization: one(organization, {
    fields: [service.organizationId],
    references: [organization.id],
  }),
}))

export const projectRelations = relations(project, ({ one, many }) => ({
  organization: one(organization, {
    fields: [project.organizationId],
    references: [organization.id],
  }),
  photos: many(projectPhoto),
}))

export const projectPhotoRelations = relations(projectPhoto, ({ one }) => ({
  project: one(project, { fields: [projectPhoto.projectId], references: [project.id] }),
}))

export const quoteRequestRelations = relations(quoteRequest, ({ one, many }) => ({
  organization: one(organization, {
    fields: [quoteRequest.organizationId],
    references: [organization.id],
  }),
  service: one(service, { fields: [quoteRequest.serviceId], references: [service.id] }),
  photos: many(quoteRequestPhoto),
  notes: many(quoteRequestNote),
  history: many(quoteRequestStatusHistory),
}))

export const quoteRequestPhotoRelations = relations(quoteRequestPhoto, ({ one }) => ({
  quoteRequest: one(quoteRequest, {
    fields: [quoteRequestPhoto.quoteRequestId],
    references: [quoteRequest.id],
  }),
}))

export const quoteRequestNoteRelations = relations(quoteRequestNote, ({ one }) => ({
  quoteRequest: one(quoteRequest, {
    fields: [quoteRequestNote.quoteRequestId],
    references: [quoteRequest.id],
  }),
  author: one(user, { fields: [quoteRequestNote.authorId], references: [user.id] }),
}))

export const quoteRequestStatusHistoryRelations = relations(
  quoteRequestStatusHistory,
  ({ one }) => ({
    quoteRequest: one(quoteRequest, {
      fields: [quoteRequestStatusHistory.quoteRequestId],
      references: [quoteRequest.id],
    }),
    author: one(user, { fields: [quoteRequestStatusHistory.authorId], references: [user.id] }),
  }),
)

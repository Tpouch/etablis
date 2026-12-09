import type { DemoMail, DemoMailSummary } from '@etabli/shared/demo'
import type { Auth } from './auth/auth'
import type { Db } from './db/client'
import type { Env } from './env'

/** File storage. Keys look like `orgs/<orgId>/(public|private)/...`. */
export interface Storage {
  put(key: string, bytes: Buffer, mime: string): Promise<void>
  get(key: string): Promise<{ bytes: Buffer; mime: string } | null>
  delete(key: string): Promise<void>
  deletePrefix(prefix: string): Promise<void>
  copyPrefix(from: string, to: string): Promise<void>
}

export interface MailMessage {
  to: string
  subject: string
  text: string
  html: string
  replyTo?: string
  /** Mailpit tags, sent as the `X-Tags` header. */
  tags?: string[]
}

export interface Mailer {
  send(message: MailMessage): Promise<void>
}

/** A captured mail as listed: the shared demo mail contract, so the demo routes return it as is. */
export type MailSummary = DemoMailSummary

/** Read access to the captured demo mails, always restricted to one tag. */
export interface MailArchive {
  list(tag: string): Promise<MailSummary[]>
  /** The summary plus `html` and `text`; `null` when the message does not exist or lacks the tag. */
  get(tag: string, id: string): Promise<DemoMail | null>
  deleteByTag(tag: string): Promise<void>
}

/**
 * Asks the web app to drop cached pages, e.g. tag `siteTag(slug)`. Throws when they could not be
 * dropped: a caller that must not fail catches it.
 */
export interface Revalidator {
  revalidate(tags: string[]): Promise<void>
}

export interface AppDeps {
  env: Env
  db: Db
  auth: Auth
  storage: Storage
  mailer: Mailer
  mailArchive: MailArchive
  revalidator: Revalidator
  now: () => Date
}

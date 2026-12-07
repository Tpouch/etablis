import { HttpRevalidator, type WarnLogger } from './adapters/http-revalidator'
import { LocalDiskStorage } from './adapters/local-disk-storage'
import { MailpitArchive } from './adapters/mailpit-archive'
import { SmtpMailer } from './adapters/smtp-mailer'
import { buildApp } from './app'
import { createAuth } from './auth/auth'
import { createDb } from './db/client'
import { loadEnv } from './env'

const env = loadEnv()
const { db, close } = createDb(env.DATABASE_URL)
// Resolved lazily: the app (and its logger) is built from these dependencies.
const log: WarnLogger = {
  warn: (details, message) => {
    app.log.warn(details, message)
  },
}

const app = await buildApp({
  env,
  db,
  auth: createAuth(db, env),
  storage: new LocalDiskStorage(env.STORAGE_DIR),
  mailer: new SmtpMailer(env.SMTP_URL, env.MAIL_FROM),
  mailArchive: new MailpitArchive(env.MAILPIT_API_URL),
  revalidator: new HttpRevalidator(env.WEB_INTERNAL_URL, env.REVALIDATE_SECRET, log),
  now: () => new Date(),
})
app.addHook('onClose', close)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close())
}

// The container needs every interface; locally, stay off the network.
await app.listen({ port: env.PORT, host: env.NODE_ENV === 'production' ? '0.0.0.0' : 'localhost' })

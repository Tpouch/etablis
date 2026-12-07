import { assertStorageKey, assertStoragePrefix } from '../src/adapters/local-disk-storage'
import type {
  MailArchive,
  MailMessage,
  Mailer,
  MailSummary,
  Revalidator,
  Storage,
} from '../src/deps'

// Settles like an async adapter: a thrown error becomes a rejection.
const settle = <T>(run: () => T): Promise<T> =>
  new Promise((resolve) => {
    resolve(run())
  })

/** Storage kept in memory, with the same key rules as LocalDiskStorage. */
export class InMemoryStorage implements Storage {
  readonly files = new Map<string, { bytes: Buffer; mime: string }>()

  put(key: string, bytes: Buffer, mime: string): Promise<void> {
    return settle(() => {
      assertStorageKey(key)
      this.files.set(key, { bytes: Buffer.from(bytes), mime })
    })
  }

  get(key: string): Promise<{ bytes: Buffer; mime: string } | null> {
    return settle(() => {
      assertStorageKey(key)
      return this.files.get(key) ?? null
    })
  }

  delete(key: string): Promise<void> {
    return settle(() => {
      assertStorageKey(key)
      this.files.delete(key)
    })
  }

  deletePrefix(prefix: string): Promise<void> {
    return settle(() => {
      assertStoragePrefix(prefix)
      for (const key of [...this.files.keys()]) {
        if (key.startsWith(prefix)) this.files.delete(key)
      }
    })
  }

  copyPrefix(from: string, to: string): Promise<void> {
    return settle(() => {
      assertStoragePrefix(from)
      assertStoragePrefix(to)
      for (const [key, file] of [...this.files]) {
        if (key.startsWith(from)) this.files.set(to + key.slice(from.length), { ...file })
      }
    })
  }
}

export class RecordingMailer implements Mailer {
  readonly sent: MailMessage[] = []

  send(message: MailMessage): Promise<void> {
    this.sent.push(message)
    return Promise.resolve()
  }
}

export interface ArchivedMail extends MailSummary {
  html: string
  text: string
  tags: string[]
}

/** Mailpit stand-in: tests push `messages`, then read `deleted` tags. */
export class FakeMailArchive implements MailArchive {
  messages: ArchivedMail[] = []
  readonly deleted: string[] = []

  list(tag: string): Promise<MailSummary[]> {
    return Promise.resolve(
      this.messages.filter((mail) => mail.tags.includes(tag)).map((mail) => summaryOf(mail)),
    )
  }

  get(tag: string, id: string): Promise<(MailSummary & { html: string; text: string }) | null> {
    const mail = this.messages.find((candidate) => candidate.id === id)
    if (!mail?.tags.includes(tag)) return Promise.resolve(null)
    return Promise.resolve({ ...summaryOf(mail), html: mail.html, text: mail.text })
  }

  deleteByTag(tag: string): Promise<void> {
    this.deleted.push(tag)
    this.messages = this.messages.filter((mail) => !mail.tags.includes(tag))
    return Promise.resolve()
  }
}

export class RecordingRevalidator implements Revalidator {
  readonly calls: string[][] = []

  revalidate(tags: string[]): Promise<void> {
    this.calls.push(tags)
    return Promise.resolve()
  }
}

function summaryOf({ id, subject, to, receivedAt, snippet }: ArchivedMail): MailSummary {
  return { id, subject, to, receivedAt, snippet }
}

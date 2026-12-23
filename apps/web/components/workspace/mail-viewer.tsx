import type { DemoMail } from '@etabli/shared/demo'

import { formatDateTime } from '../../lib/format-date'

type Mailbox = DemoMail['from']

const formatMailbox = ({ name, address }: Mailbox) =>
  name === '' ? address : `${name} <${address}>`

/**
 * A mail of the demo (Figma 28:1640). Its HTML holds what a visitor typed: it is only rendered in
 * a fully sandboxed frame, with no script, form, link target or access to the workspace.
 */
export function MailViewer({ mail }: Readonly<{ mail: DemoMail }>) {
  const headers = [
    ['De', formatMailbox(mail.from)],
    ['À', mail.to.map(formatMailbox).join(', ')],
    ['Objet', mail.subject],
    ['Date', formatDateTime(mail.createdAt)],
  ]
  return (
    <article
      id="message"
      aria-label={mail.subject}
      // On a wide screen the mail is already in view, next to the list.
      className="flex min-w-0 scroll-mt-4 flex-col gap-4 lg:scroll-mt-[100vh]"
    >
      <dl className="flex flex-col gap-2 bg-surface p-5 text-[0.8125rem] leading-5">
        {headers.map(([label, value]) => (
          <div key={label} className="flex gap-4">
            <dt className="w-15 shrink-0 text-text-secondary">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <iframe
        title="Contenu de l'email"
        sandbox=""
        srcDoc={mail.html}
        className="h-160 w-full border border-border-subtle bg-elevated"
      />
    </article>
  )
}

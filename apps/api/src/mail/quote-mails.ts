import type { Budget, ContactPreference, Timeframe } from '@etabli/shared/enums'
import {
  BUDGET_LABELS,
  CONTACT_PREFERENCE_LABELS,
  NBSP,
  TIMEFRAME_LABELS,
} from '@etabli/shared/labels'
import {
  maskCommune,
  maskContactsInText,
  maskEmail,
  maskName,
  maskPhone,
} from '@etabli/shared/mask'
import type { MailMessage } from '../deps'

/** What the two mails of a quote request show. In demo mode, the personal data is already masked. */
export interface QuoteMailView {
  reference: string
  businessName: string
  workType: string
  description: string
  commune: string
  budget: Budget
  timeframe: Timeframe
  timeframeDependsOnOtherWork: boolean
  name: string
  email: string
  phone: string
  contactPreference: ContactPreference
  photoCount: number
}

export type RenderedMail = Omit<MailMessage, 'to' | 'tags'>

/** The Mailpit tag of every mail a demo instance sends: its mailbox lists only this tag. */
export function demoMailTag(demoKey: string): string {
  return `demo-${demoKey}`
}

/** The one address every mail of a demo instance goes to. `.invalid` never resolves. */
function demoMailbox(demoKey: string): string {
  return `${demoMailTag(demoKey)}@demo.etabli.invalid`
}

/** The acknowledgement to the customer and the notification to the business, in French. */
export function renderQuoteMails(view: QuoteMailView): {
  toCustomer: RenderedMail
  toBusiness: RenderedMail
} {
  // Labels chosen from lists, never typed: the acknowledgement may show them.
  const choices: Row[] = [
    ['Budget', BUDGET_LABELS[view.budget]],
    [
      'Délai',
      TIMEFRAME_LABELS[view.timeframe] +
        (view.timeframeDependsOnOtherWork ? ", selon l'avancement d'autres travaux" : ''),
    ],
    ['Photos', String(view.photoCount)],
  ]

  return {
    // Anyone can type any address in the form, so the acknowledgement carries none of the
    // visitor's text: it cannot relay a message to a stranger's inbox.
    toCustomer: render({
      subject: `Votre demande de devis ${view.reference} a bien été envoyée`,
      intro: [
        'Bonjour,',
        `Votre demande de devis a bien été transmise à ${view.businessName}, qui vous recontactera rapidement.`,
      ],
      rows: [['Référence', view.reference], ...choices],
      outro: [
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
        view.businessName,
      ],
    }),
    toBusiness: render({
      subject: `Nouvelle demande de devis ${view.reference} de ${view.name}`,
      intro: ['Une nouvelle demande de devis est arrivée depuis votre site.'],
      rows: [
        ['Référence', view.reference],
        ['Client', view.name],
        ['Email', view.email],
        ['Téléphone', view.phone],
        ['Contact préféré', CONTACT_PREFERENCE_LABELS[view.contactPreference]],
        ['Travaux', view.workType],
        ['Commune', view.commune],
        ...choices,
      ],
      description: view.description,
      outro: ['Retrouvez-la dans votre espace pro pour y répondre.'],
    }),
  }
}

/**
 * The two mails of a quote request, addressed. Outside demo mode, the customer gets the
 * acknowledgement and the business the notification, with the customer as `Reply-To`. In demo
 * mode both go to the instance's mailbox, tagged for it, with no `Reply-To`, the name, email,
 * phone and commune masked, and any phone number or address written in the work type, the
 * description or the business name masked too. The visitor edits their copy of the site, so a
 * service title (the work type) and the business name are their text as well. A person's name
 * typed in one of these three is not detected.
 */
export function buildQuoteMails(
  view: QuoteMailView,
  { businessEmail, demoKey }: { businessEmail: string; demoKey: string | null },
): MailMessage[] {
  if (demoKey === null) {
    const { toCustomer, toBusiness } = renderQuoteMails(view)
    return [
      { ...toCustomer, to: view.email },
      { ...toBusiness, to: businessEmail, replyTo: view.email },
    ]
  }
  const { toCustomer, toBusiness } = renderQuoteMails({
    ...view,
    businessName: maskContactsInText(view.businessName),
    name: maskName(view.name),
    email: maskEmail(view.email),
    phone: maskPhone(view.phone),
    commune: maskCommune(view.commune),
    workType: maskContactsInText(view.workType),
    description: maskContactsInText(view.description),
  })
  const routing = { to: demoMailbox(demoKey), tags: [demoMailTag(demoKey)] }
  return [
    { ...toCustomer, ...routing },
    { ...toBusiness, ...routing },
  ]
}

type Row = [label: string, value: string]

function render({
  subject,
  intro,
  rows,
  description,
  outro,
}: {
  subject: string
  intro: string[]
  rows: Row[]
  description?: string
  outro: string[]
}): RenderedMail {
  // French typography: a non-breaking space before the colon.
  const text = [
    ...intro,
    rows.map(([label, value]) => `${label}${NBSP}: ${value}`).join('\n'),
    ...(description === undefined ? [] : [`Description${NBSP}:\n${description}`]),
    ...outro,
  ].join('\n\n')

  const html = [
    ...intro.map((line) => `<p>${escapeHtml(line)}</p>`),
    `<ul>${rows
      .map(([label, value]) => `<li><strong>${label}</strong>${NBSP}: ${escapeHtml(value)}</li>`)
      .join('')}</ul>`,
    ...(description === undefined
      ? []
      : [
          `<p><strong>Description</strong>${NBSP}:<br>${escapeHtml(description).replaceAll('\n', '<br>')}</p>`,
        ]),
    ...outro.map((line) => `<p>${escapeHtml(line)}</p>`),
  ].join('\n')

  return { subject, text, html }
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/**
 * Text typed by a visitor, made safe inside HTML. Five characters do not justify a dependency
 * (and a lockfile change shared by the whole wave).
 */
function escapeHtml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)
}

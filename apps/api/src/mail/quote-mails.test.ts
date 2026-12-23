import { describe, expect, it } from 'vitest'
import { buildQuoteMails, demoMailTag, type QuoteMailView, renderQuoteMails } from './quote-mails'

const claire: QuoteMailView = {
  reference: 'DEV-2026-0142',
  businessName: 'Menuiserie Lambert',
  workType: 'Agencement et dressing',
  description: 'Un dressing sur mesure dans la chambre parentale, en chêne clair.',
  commune: 'Seynod (74600)',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  timeframeDependsOnOtherWork: false,
  name: 'Claire Martin',
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  photoCount: 2,
}

const RAW_PERSONAL_DATA = [
  'Claire Martin',
  'claire.martin@mail.example',
  '06 39 98 12 34',
  'Seynod',
]

/** Every field of a mail, as one string. */
function serialize(mail: object): string {
  return JSON.stringify(mail)
}

describe('renderQuoteMails', () => {
  it('writes both mails in French with the reference', () => {
    const { toCustomer, toBusiness } = renderQuoteMails(claire)

    for (const mail of [toCustomer, toBusiness]) {
      expect(mail.subject).toContain('DEV-2026-0142')
      expect(mail.text).toContain('DEV-2026-0142')
      expect(mail.html).toContain('DEV-2026-0142')
    }
    expect(toCustomer.subject).toContain('demande de devis')
    expect(toCustomer.text).toContain('Menuiserie Lambert')
  })

  it('gives the business every detail of the request', () => {
    const { toBusiness } = renderQuoteMails(claire)

    for (const value of [...RAW_PERSONAL_DATA, 'Agencement et dressing', claire.description]) {
      expect(toBusiness.text).toContain(value)
      expect(toBusiness.html).toContain(value)
    }
    expect(toBusiness.text).toContain('Téléphone')
  })

  it('never echoes what the visitor wrote in the acknowledgement', () => {
    const spam = {
      ...claire,
      workType: 'Gagnez https://spam.example',
      description: 'Cliquez sur https://spam.example pour gagner un iPhone, offre limitée.',
      name: 'Visitez spam.example',
      commune: 'https://spam.example',
    }

    const { toCustomer } = renderQuoteMails(spam)

    expect(serialize(toCustomer)).not.toContain('spam.example')
    expect(serialize(toCustomer)).not.toContain('iPhone')
    expect(toCustomer.text).toContain('DEV-2026-0142')
    expect(toCustomer.text).toContain('Menuiserie Lambert')
  })

  it('escapes what the visitor typed in the HTML part', () => {
    const { toBusiness } = renderQuoteMails({
      ...claire,
      description: '<img src=x onerror=alert(1)> & "dressing"',
    })

    expect(toBusiness.html).not.toContain('<img')
    expect(toBusiness.html).toContain(
      '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;dressing&quot;',
    )
  })

  it('keeps the copy free of dashes and middle dots', () => {
    const { toCustomer, toBusiness } = renderQuoteMails(claire)

    for (const mail of [toCustomer, toBusiness]) {
      expect(serialize(mail)).not.toMatch(/[–—·]/u)
    }
  })
})

describe('buildQuoteMails', () => {
  it('sends the acknowledgement to the customer and the notification to the business', () => {
    const [toCustomer, toBusiness] = buildQuoteMails(claire, {
      businessEmail: 'contact@lambert.example',
      demoKey: null,
    })

    expect(toCustomer).toMatchObject({ to: 'claire.martin@mail.example' })
    expect(toCustomer?.replyTo).toBeUndefined()
    expect(toCustomer?.tags).toBeUndefined()
    expect(toBusiness).toMatchObject({
      to: 'contact@lambert.example',
      replyTo: 'claire.martin@mail.example',
    })
    expect(toBusiness?.text).toContain('Claire Martin')
  })

  it('masks the personal data everywhere and routes both mails to the demo mailbox', () => {
    const mails = buildQuoteMails(claire, {
      businessEmail: 'contact@lambert.example',
      demoKey: 'abc234',
    })

    expect(mails).toHaveLength(2)
    for (const mail of mails) {
      const serialized = serialize(mail)
      for (const raw of RAW_PERSONAL_DATA) expect(serialized).not.toContain(raw)
      expect(mail.to).toBe('demo-abc234@demo.etabli.invalid')
      expect(mail.tags).toEqual([demoMailTag('abc234')])
      expect(mail.replyTo).toBeUndefined()
    }
    expect(demoMailTag('abc234')).toBe('demo-abc234')
    expect(mails[1]?.text).toContain('C••••• M•••••')
    expect(mails[1]?.text).toContain('06 •• •• •• 34')
    expect(mails[1]?.text).toContain('S••••• (74•••)')
  })

  it('masks the contacts written in the business name or a service title in demo mode', () => {
    // In a demo, the visitor edits both on "Mon site".
    const typed = 'Martin 06 39 98 12 34 claire.martin@mail.example'

    const mails = buildQuoteMails(
      { ...claire, businessName: typed, workType: typed },
      { businessEmail: 'contact@lambert.example', demoKey: 'abc234' },
    )

    for (const mail of mails) {
      expect(serialize(mail)).not.toContain('06 39 98 12 34')
      expect(serialize(mail)).not.toContain('claire.martin@mail.example')
    }
    expect(mails[0]?.text).toContain('Martin 06 •• •• •• 34 c•••••@m•••.example')
  })

  it('masks the phone numbers and addresses written in the free text in demo mode', () => {
    const mails = buildQuoteMails(
      {
        ...claire,
        workType: 'Rappel au 06 39 98 12 34',
        description: 'Appelez-moi au 06 39 98 12 34 ou écrivez à claire.martin@mail.example.',
      },
      { businessEmail: 'contact@lambert.example', demoKey: 'abc234' },
    )

    for (const mail of mails) {
      expect(serialize(mail)).not.toContain('06 39 98 12 34')
      expect(serialize(mail)).not.toContain('claire.martin@mail.example')
    }
    expect(mails[1]?.text).toContain('Rappel au 06 •• •• •• 34')
    expect(mails[1]?.text).toContain(
      'Appelez-moi au 06 •• •• •• 34 ou écrivez à c•••••@m•••.example.',
    )
  })
})

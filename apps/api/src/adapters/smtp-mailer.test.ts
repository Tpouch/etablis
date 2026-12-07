import { createTransport } from 'nodemailer'
import { describe, expect, it, vi } from 'vitest'
import { SmtpMailer } from './smtp-mailer'

const FROM = 'Établi <no-reply@etabli.devgoblin.fr>'

// Nodemailer's JSON transport builds the message without sending it.
async function sendAndCapture(message: Parameters<SmtpMailer['send']>[0]) {
  const transporter = createTransport({ jsonTransport: true })
  const sendMail = vi.spyOn(transporter, 'sendMail')
  await new SmtpMailer(transporter, FROM).send(message)
  const info = (await sendMail.mock.results[0]?.value) as { message: string }
  return JSON.parse(info.message) as {
    from: { address: string; name: string }
    to: { address: string }[]
    replyTo?: { address: string }[]
    subject: string
    text: string
    html: string
    headers: Record<string, string>
  }
}

describe('SmtpMailer', () => {
  it('sends the message from the configured address', async () => {
    const sent = await sendAndCapture({
      to: 'atelier@lambert.example',
      subject: 'Nouvelle demande DEV-2026-0001',
      text: 'Bonjour',
      html: '<p>Bonjour</p>',
      replyTo: 'claire@mail.example',
    })

    expect(sent.from).toEqual({ address: 'no-reply@etabli.devgoblin.fr', name: 'Établi' })
    expect(sent.to).toEqual([{ address: 'atelier@lambert.example', name: '' }])
    expect(sent.replyTo).toEqual([{ address: 'claire@mail.example', name: '' }])
    expect(sent.subject).toBe('Nouvelle demande DEV-2026-0001')
    expect(sent.text).toBe('Bonjour')
    expect(sent.html).toBe('<p>Bonjour</p>')
    expect(sent.headers).not.toHaveProperty('X-Tags')
  })

  it('turns tags into the X-Tags header read by Mailpit', async () => {
    const sent = await sendAndCapture({
      to: 'demo-ab2c7d@demo.etabli.invalid',
      subject: 'Votre demande',
      text: 'Bonjour',
      html: '<p>Bonjour</p>',
      tags: ['demo-ab2c7d', 'quote'],
    })

    expect(sent.headers['X-Tags']).toBe('demo-ab2c7d, quote')
  })

  it('accepts an SMTP connection URL', () => {
    expect(new SmtpMailer('smtp://localhost:1025', FROM)).toBeInstanceOf(SmtpMailer)
  })
})

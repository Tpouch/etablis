import { createTransport, type Transporter } from 'nodemailer'
import type { MailMessage, Mailer } from '../deps'

/** Sends mail over SMTP (Mailpit in development and in the demo). */
export class SmtpMailer implements Mailer {
  private readonly transporter: Transporter

  /** `transport` is an SMTP connection URL, or a ready transporter (tests). */
  constructor(
    transport: string | Transporter,
    private readonly from: string,
  ) {
    this.transporter = typeof transport === 'string' ? createTransport(transport) : transport
  }

  async send({ to, subject, text, html, replyTo, tags }: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      html,
      replyTo,
      headers: tags?.length ? { 'X-Tags': tags.join(', ') } : undefined,
    })
  }
}

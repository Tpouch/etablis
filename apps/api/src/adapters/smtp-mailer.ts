import { createTransport, type Transporter } from 'nodemailer'
import type { MailMessage, Mailer } from '../deps'

/** Sends mail over SMTP (Mailpit in development and in the demo). */
export class SmtpMailer implements Mailer {
  private readonly transporter: Transporter

  /**
   * `transport` is an SMTP connection URL, or a ready transporter (tests).
   *
   * TLS follows the URL: `smtps://` connects over TLS, `smtp://` does not. The
   * only SMTP server in V1 is Mailpit, reached in clear text on localhost in
   * development and on the private container network in production, never
   * across the internet. A real relay must be configured with `smtps://`.
   */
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

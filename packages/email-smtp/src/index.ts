import type { EmailMessage, EmailTransport } from '@tradk/email';
import { createTransport } from 'nodemailer';

export interface SmtpOptions {
  /**
   * The server, with the user and password if it needs them:
   * `smtps://user:password@smtp.example.com`. Characters like `@` in them have
   * to be URL-encoded.
   */
  url: string;
}

/**
 * Sends emails through a mail server:
 *
 *   createMailer({ transport: useSmtp({ url: process.env.SMTP_URL }), ... })
 */
export function useSmtp({ url }: SmtpOptions): EmailTransport {
  const server = createTransport(url);

  return {
    name: 'smtp',

    async send({ id, attachments = [], ...message }) {
      await server.sendMail({
        ...message,
        messageId: messageId(id, message.from),
        attachments: attachments.map(({ content, ...file }) => ({
          ...file,
          content: Buffer.from(content),
        })),
      });
    },
  };
}

/** The same on each attempt, so that mail servers can recognize an email they had. */
function messageId(id: string, from: EmailMessage['from']): string {
  const domain = /@([^\s>]+)/.exec(from)?.[1] ?? 'localhost';

  return `<${id}@${domain}>`;
}

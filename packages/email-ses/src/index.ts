import {
  type Attachment,
  SendEmailCommand,
  SESv2Client,
  type SESv2ClientConfig,
} from '@aws-sdk/client-sesv2';
import type { EmailAttachment, EmailTransport } from '@tradk/email';

import { encodeName } from './encodeName.js';

/**
 * The AWS client's own options. Without `region` and `credentials` it finds
 * them itself: in the environment, `~/.aws`, or the server's role, which needs
 * to be allowed `ses:SendEmail`.
 */
export interface SesOptions extends SESv2ClientConfig {
  /** One of SES's configuration sets, e.g. to get events about deliveries. */
  configurationSet?: string;
}

/**
 * Sends emails with Amazon SES:
 *
 *   createMailer({ transport: useSes({ region: 'ap-southeast-2' }), ... })
 *
 * SES has to know the domain or the address that they're from.
 */
export function useSes({
  configurationSet,
  ...config
}: SesOptions = {}): EmailTransport {
  const client = new SESv2Client(config);

  return {
    name: 'ses',

    async send({ from, to, subject, html, text, attachments }) {
      const { MessageId } = await client.send(
        new SendEmailCommand({
          FromEmailAddress: encodeName(from),
          Destination: { ToAddresses: [encodeName(to)] },
          ConfigurationSetName: configurationSet,
          Content: {
            Simple: {
              Subject: utf8(subject),
              Body: { Html: utf8(html), Text: utf8(text) },
              Attachments: attachments?.map(toSes),
            },
          },
        }),
      );

      return { providerId: MessageId };
    },
  };
}

function toSes({
  filename,
  contentType,
  content,
}: EmailAttachment): Attachment {
  return {
    FileName: filename,
    ContentType: contentType,
    ContentDisposition: 'ATTACHMENT',
    ContentTransferEncoding: 'BASE64',
    RawContent: content,
  };
}

function utf8(text: string): { Data: string; Charset: string } {
  return { Data: text, Charset: 'UTF-8' };
}

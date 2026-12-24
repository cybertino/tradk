import { randomUUID } from 'node:crypto';
import type { Mailer, RenderedEmail } from '@tradk/email';
import {
  itemData,
  type GetSource,
  type ItemRequest,
  type PreviewSource,
} from '@tradk/template-preview';

import type { MailerInfo, SendRequest, SendResult } from '../shared/api.js';

export interface MailerSource extends PreviewSource {
  mailer: Mailer;
}

/** What the page can ask for, by path. */
export function createApi(getSource: GetSource<MailerSource>) {
  return {
    '/api/mailer': async () => describeMailer(await getSource()),
    '/api/render': async (body: ItemRequest) => render(await getSource(), body),
    '/api/send': async (body: SendRequest) => sendTest(await getSource(), body),
  };
}

function describeMailer({ mailer }: MailerSource): MailerInfo {
  return { transport: mailer.transport.name };
}

async function render(
  source: MailerSource,
  request: ItemRequest,
): Promise<RenderedEmail> {
  return source.mailer.render(request.name, itemData(source, request));
}

/** Sends the email to the given addresses instead of its own. */
async function sendTest(
  source: MailerSource,
  { to, ...request }: SendRequest,
): Promise<SendResult> {
  if (to.length === 0) {
    throw new Error('Give an address to send the email to.');
  }

  const { subject, html, text } = await render(source, request);

  for (const address of to) {
    await source.mailer.send({
      id: randomUUID(),
      to: address,
      subject,
      html,
      text,
    });
  }

  const { attachments } = source.mailer.emails[request.name]!;

  return { sent: to.length, withoutAttachments: attachments !== undefined };
}

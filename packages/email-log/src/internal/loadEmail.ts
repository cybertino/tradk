import { and, eq } from '@tradk/db';
import type { LoggedEmail } from '@tradk/email';
import { defineAction } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';

/** An email to send again, if what it said is still there. */
export const loadEmail = defineAction(
  async ({ db }, id: string): Promise<LoggedEmail | undefined> => {
    const row = await db
      .query(SentEmails)
      .join(EmailContents, (email, content) => eq(content.emailId, email.id))
      .where((email) => and(eq(email.id, id), eq(email.status, 'sent')))
      .select((email, content) => ({
        name: email.name,
        reference: email.reference,
        to: email.recipient,
        subject: email.subject,
        attachments: email.attachments,
        payload: content.payload,
        html: content.html,
        text: content.text,
      }))
      .first();

    if (!row) {
      return undefined;
    }

    const { name, payload, reference } = row;

    return {
      name,
      payload,
      reference: reference ?? undefined,
      // A sent email has all of these
      to: row.to!,
      subject: row.subject!,
      html: row.html!,
      text: row.text!,
      attachments: row.attachments ?? [],
    };
  },
);

import { eq } from '@tradk/db';
import type { LoggedEmail } from '@tradk/email';
import { defineAction } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';

/** An email to send again, if what it said is still there. */
export const loadEmail = defineAction(
  async ({ db }, id: string): Promise<LoggedEmail | undefined> => {
    const row = await db
      .query(SentEmails)
      .join(EmailContents, (email, content) => eq(content.emailId, email.id))
      .where((email) => eq(email.id, id))
      .select((email, content) => ({
        name: email.name,
        reference: email.reference,
        to: email.recipient,
        subject: email.subject,
        payload: content.payload,
        html: content.html,
        text: content.text,
      }))
      .first();

    return row && { ...row, reference: row.reference ?? undefined };
  },
);

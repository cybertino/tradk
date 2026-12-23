import { databaseTime } from '@tradk/db';
import type { KeepContent, SentEmail } from '@tradk/email';
import { defineAction, type ActionContext } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';
import { DAY } from '../utils/days.js';

export interface SaveEmailInput {
  email: SentEmail;
  keepContent: KeepContent;
}

/** Does nothing if the log has the email: two workers may have sent it. */
export const saveEmail = defineAction(
  async (context, { email, keepContent }: SaveEmailInput) => {
    const { id, name, message, providerId, reference } = email;
    const keep = keepContent !== false;

    const [saved] = await context.db
      .insert(SentEmails)
      .values({
        id,
        name,
        recipient: message.to,
        subject: message.subject,
        reference,
        providerId,
        storage: keep ? 'database' : null,
        missingReason: keep ? null : 'not_kept',
      })
      .onConflictDoNothing()
      .returning((t) => ({ id: t.id }));

    if (saved && keep) {
      await saveContent(context, email, keepContent);
    }
  },
);

async function saveContent(
  { db }: ActionContext,
  { id, payload, message }: SentEmail,
  keepContent: Exclude<KeepContent, false>,
): Promise<void> {
  await db.insert(EmailContents).values({
    emailId: id,
    payload,
    html: message.html,
    text: message.text,
    expiresAt:
      keepContent === 'forever' ? null : databaseTime(keepContent.days * DAY),
  });
}

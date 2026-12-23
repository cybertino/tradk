import { eq } from '@tradk/db';
import { ActionError, defineAction } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';

/** With its `content`, or `missingReason` if there's none. */
export const getSentEmail = defineAction(async ({ db }, id: string) => {
  const email = await db
    .query(SentEmails)
    .where((t) => eq(t.id, id))
    .first();

  if (!email) {
    throw new ActionError('NOT_FOUND', `The log has no email "${id}".`, {
      entity: SentEmails.tableName,
      id,
    });
  }

  const content = await db
    .query(EmailContents)
    .where((t) => eq(t.emailId, id))
    .select((t) => ({ payload: t.payload, html: t.html, text: t.text }))
    .first();

  return { ...email, content };
});

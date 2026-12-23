import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';

/**
 * With its `content`, or `missingReason` if there's none. `undefined` if the
 * log doesn't have the email (anymore).
 */
export const getSentEmail = defineAction(async ({ db }, id: string) => {
  const email = await db
    .query(SentEmails)
    .where((t) => eq(t.id, id))
    .first();

  if (!email) {
    return undefined;
  }

  const content = await db
    .query(EmailContents)
    .where((t) => eq(t.emailId, id))
    .select((t) => ({ payload: t.payload, html: t.html, text: t.text }))
    .first();

  return { ...email, content };
});

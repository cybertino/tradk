import { eq } from '@tradk/db';
import { ActionError, defineAction } from '@tradk/framework';

import { failuresOf } from '../internal/failuresOf.js';
import { EmailContents, SentEmails } from '../tables/index.js';

/**
 * With its `content`, or `missingReason` if there's none, and the attempts that
 * failed. An email that isn't sent has neither.
 */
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

  const failures = (await failuresOf(db, [id]))(id);

  return { ...email, content: sentContent(content), failures };
});

interface Content {
  payload: unknown;
  html: string | null;
  text: string | null;
}

function sentContent(content: Content | undefined) {
  if (!content || content.html === null || content.text === null) {
    return undefined;
  }

  const { payload, html, text } = content;

  return { payload, html, text };
}

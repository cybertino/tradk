import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentEmails } from '../tables/index.js';

export const isSent = defineAction(async ({ db }, id: string) => {
  const email = await db
    .query(SentEmails)
    .where((t) => and(eq(t.id, id), eq(t.status, 'sent')))
    .select((t) => ({ id: t.id }))
    .first();

  return email !== undefined;
});

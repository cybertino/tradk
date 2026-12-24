import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentMessages } from '../tables/index.js';

export const isSent = defineAction(async ({ db }, id: string) => {
  const sms = await db
    .query(SentMessages)
    .where((t) => and(eq(t.id, id), eq(t.status, 'sent')))
    .select((t) => ({ id: t.id }))
    .first();

  return sms !== undefined;
});

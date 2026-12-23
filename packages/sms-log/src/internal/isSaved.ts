import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentMessages } from '../tables/index.js';

export const isSaved = defineAction(async ({ db }, id: string) => {
  const sms = await db
    .query(SentMessages)
    .where((t) => eq(t.id, id))
    .select((t) => ({ id: t.id }))
    .first();

  return sms !== undefined;
});

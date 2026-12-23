import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentEmails } from '../tables/index.js';

export const isSaved = defineAction(async ({ db }, id: string) => {
  const email = await db
    .query(SentEmails)
    .where((t) => eq(t.id, id))
    .select((t) => ({ id: t.id }))
    .first();

  return email !== undefined;
});

import { and, eq, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentEmails } from '../tables/index.js';

/** Of several at once, only one starts it. */
export const startRetry = defineAction(async ({ db }, id: string) => {
  const [started] = await db
    .update(SentEmails)
    .set({ status: 'retrying' })
    .where((t) =>
      and(eq(t.id, id), eq(t.status, 'failed'), isNull(t.missingReason)),
    )
    .returning((t) => ({ id: t.id }));

  return started !== undefined;
});

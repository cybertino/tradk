import { databaseTime, inArray, lt } from '@tradk/db';
import { defineAction, type ActionContext } from '@tradk/framework';

import { SentMessages } from '../tables/index.js';
import { DAY } from '../utils/days.js';

/** How many are removed at once, so that no SMS waits long for it. */
const BATCH = 100;

export type KeepEntries = { days: number } | 'forever';

/**
 * Removes some of the texts and the entries that were kept long enough.
 * They're locked in order, so that several workers can do it at once.
 */
export const removeExpired = defineAction(
  async (context, { keepEntries }: { keepEntries: KeepEntries }) => {
    await removeTexts(context);

    if (keepEntries !== 'forever') {
      await removeEntries(context, keepEntries.days);
    }
  },
);

async function removeTexts({ db }: ActionContext): Promise<void> {
  const expired = await db
    .query(SentMessages)
    .where((t) => lt(t.textExpiresAt, databaseTime()))
    .orderBy((t) => t.textExpiresAt)
    .orderBy((t) => t.id)
    .limit(BATCH)
    .forUpdate()
    .select((t) => ({ id: t.id }));
  const ids = expired.map(({ id }) => id);

  if (ids.length > 0) {
    await db
      .update(SentMessages)
      .set({
        text: null,
        payload: null,
        textExpiresAt: null,
        missingReason: 'expired',
      })
      .where((t) => inArray(t.id, ids));
  }
}

/** With their texts, if those are kept longer. */
async function removeEntries(
  { db }: ActionContext,
  days: number,
): Promise<void> {
  const old = await db
    .query(SentMessages)
    .where((t) => lt(t.sentAt, databaseTime(-days * DAY)))
    .orderBy((t) => t.sentAt)
    .orderBy((t) => t.id)
    .limit(BATCH)
    .forUpdate()
    .select((t) => ({ id: t.id }));
  const ids = old.map(({ id }) => id);

  if (ids.length > 0) {
    await db.delete(SentMessages).where((t) => inArray(t.id, ids));
  }
}

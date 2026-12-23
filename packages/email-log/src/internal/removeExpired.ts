import { databaseTime, inArray, lt } from '@tradk/db';
import { defineAction, type ActionContext } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';
import { DAY } from '../utils/days.js';

/** How many are removed at once, so that no email waits long for it. */
const BATCH = 100;

export type KeepEntries = { days: number } | 'forever';

/**
 * Removes some of the contents and the entries that were kept long enough.
 * They're locked in order, so that several workers can do it at once.
 */
export const removeExpired = defineAction(
  async (context, { keepEntries }: { keepEntries: KeepEntries }) => {
    await removeContents(context);

    if (keepEntries !== 'forever') {
      await removeEntries(context, keepEntries.days);
    }
  },
);

async function removeContents({ db }: ActionContext): Promise<void> {
  const expired = await db
    .query(EmailContents)
    .where((t) => lt(t.expiresAt, databaseTime()))
    .orderBy((t) => t.expiresAt)
    .limit(BATCH)
    .forUpdate()
    .select((t) => ({ id: t.emailId }));
  const ids = expired.map(({ id }) => id);

  if (ids.length === 0) {
    return;
  }

  await db.delete(EmailContents).where((t) => inArray(t.emailId, ids));
  await db
    .update(SentEmails)
    .set({ storage: null, missingReason: 'expired' })
    .where((t) => inArray(t.id, ids));
}

/** With their contents, if those are kept longer. */
async function removeEntries(
  { db }: ActionContext,
  days: number,
): Promise<void> {
  const old = await db
    .query(SentEmails)
    .where((t) => lt(t.sentAt, databaseTime(-days * DAY)))
    .orderBy((t) => t.sentAt)
    .limit(BATCH)
    .forUpdate()
    .select((t) => ({ id: t.id }));
  const ids = old.map(({ id }) => id);

  if (ids.length > 0) {
    await db.delete(SentEmails).where((t) => inArray(t.id, ids));
  }
}

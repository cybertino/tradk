import {
  and,
  columnsOf,
  databaseTime,
  eq,
  ne,
  sql,
  type DbContext,
} from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { FailedSms, KeepText } from '@tradk/sms';

import { SentMessages, SmsFailures, type SmsStatus } from '../tables/index.js';
import { errorCode, errorTexts } from '../utils/errorDetails.js';
import { keptText } from '../utils/keptText.js';

export interface SaveFailureInput {
  sms: FailedSms;
  keepText: KeepText;
}

/** Does nothing if the SMS is sent: another worker did it meanwhile. */
export const saveFailure = defineAction(
  async ({ db }, { sms, keepText }: SaveFailureInput) => {
    const attempt =
      (await updateEntry(db, sms, keepText)) ??
      (await addEntry(db, sms, keepText));

    if (attempt === undefined) {
      return;
    }

    const { id, transport, stage, error } = sms;

    await db.insert(SmsFailures).values({
      smsId: id,
      attempt,
      transport,
      stage,
      code: errorCode(error),
      ...(keepText !== false && errorTexts(error)),
    });
  },
);

/** Returns which attempt it was, if there were others. */
async function updateEntry(
  db: DbContext,
  sms: FailedSms,
  keepText: KeepText,
): Promise<number | undefined> {
  const { id, to, text } = sms;

  const [entry] = await db
    .update(SentMessages)
    .set({
      status: statusOf(sms),
      attempts: sql`${columnsOf(SentMessages).attempts} + 1`,
      sentAt: databaseTime(),
      // Not known this time, maybe, but before
      ...(to !== undefined && { recipient: cut(to) }),
      ...(text !== undefined && keepText !== false && { text }),
    })
    .where((t) => and(eq(t.id, id), ne(t.status, 'sent')))
    .returning((t) => ({ attempts: t.attempts }));

  return entry?.attempts;
}

async function addEntry(
  db: DbContext,
  sms: FailedSms,
  keepText: KeepText,
): Promise<number | undefined> {
  if (sms.skipped) {
    return undefined;
  }

  const { id, name, payload, to, text, reference } = sms;

  const [added] = await db
    .insert(SentMessages)
    .values({
      id,
      name,
      status: statusOf(sms),
      recipient: to && cut(to),
      reference,
      payload: keepText === false ? null : payload,
      ...keptText(text, keepText),
    })
    .onConflictDoNothing()
    .returning((t) => ({ attempts: t.attempts }));

  return added?.attempts;
}

/** What isn't a number can be longer than the column. */
function cut(recipient: string): string {
  return recipient.slice(0, 255);
}

function statusOf({ willRetry }: FailedSms): SmsStatus {
  return willRetry ? 'retrying' : 'failed';
}

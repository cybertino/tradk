import { and, columnsOf, databaseTime, eq, ne, sql } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { KeepText, SentSms } from '@tradk/sms';

import { SentMessages } from '../tables/index.js';
import { keptText } from '../utils/keptText.js';

export interface SaveSmsInput {
  sms: SentSms;
  keepText: KeepText;
}

/**
 * A new entry, or that of the attempts that failed. Does nothing if the log has
 * it as sent: two workers may have sent it.
 */
export const saveSms = defineAction(
  async ({ db }, { sms, keepText }: SaveSmsInput) => {
    const { id, name, message, parts, providerId, reference } = sms;
    const entry = {
      name,
      recipient: message.to,
      reference,
      parts,
      providerId,
      ...keptText(message.text, keepText),
    };

    const [added] = await db
      .insert(SentMessages)
      .values({ id, ...entry })
      .onConflictDoNothing()
      .returning((t) => ({ id: t.id }));

    if (added) {
      return;
    }

    await db
      .update(SentMessages)
      .set({
        ...entry,
        payload: null,
        status: 'sent',
        attempts: sql`${columnsOf(SentMessages).attempts} + 1`,
        sentAt: databaseTime(),
      })
      .where((t) => and(eq(t.id, id), ne(t.status, 'sent')));
  },
);

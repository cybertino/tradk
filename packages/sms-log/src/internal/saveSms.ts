import { databaseTime } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { KeepText, SentSms } from '@tradk/sms';

import { SentMessages } from '../tables/index.js';
import { DAY } from '../utils/days.js';

export interface SaveSmsInput {
  sms: SentSms;
  keepText: KeepText;
}

/** Does nothing if the log has the SMS: two workers may have sent it. */
export const saveSms = defineAction(
  async ({ db }, { sms, keepText }: SaveSmsInput) => {
    const { id, name, message, parts, providerId, reference } = sms;

    await db
      .insert(SentMessages)
      .values({
        id,
        name,
        recipient: message.to,
        reference,
        parts,
        providerId,
        ...textColumns(message.text, keepText),
      })
      .onConflictDoNothing();
  },
);

function textColumns(text: string, keepText: KeepText) {
  if (keepText === false) {
    return { missingReason: 'not_kept' as const };
  }

  if (keepText === 'forever') {
    return { text };
  }

  return { text, textExpiresAt: databaseTime(keepText.days * DAY) };
}

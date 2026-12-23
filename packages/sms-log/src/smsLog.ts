import { definePlugin } from '@tradk/framework';
import type { KeepText, SmsLog } from '@tradk/sms';

import { listSentSms } from './actions/listSentSms.js';
import { isSaved } from './internal/isSaved.js';
import { removeExpired, type KeepEntries } from './internal/removeExpired.js';
import { saveSms } from './internal/saveSms.js';
import migrations from './migrations/index.js';
import { SentMessages } from './tables/index.js';

export interface SmsLogOptions {
  /**
   * How long to keep what an SMS said. 30 days by default. An SMS can have its
   * own: `defineSms({ keepText })`. Applies to SMS sent from now on.
   */
  keepText?: KeepText;
  /**
   * How long to keep that an SMS was sent: to whom, when and in how many
   * parts. 365 days by default. After that its text goes too.
   */
  keepEntries?: KeepEntries;
}

const plugin = definePlugin(() => ({
  name: 'smsLog',
  tables: { SentMessages },
  actions: { listSentSms },
  migrations,
}));

/**
 * Remembers the SMS the app sends. It's both the texter's log and a plugin:
 *
 *   export const log = smsLog({ keepText: { days: 30 } });
 *
 *   createTexter({ ..., log });
 *   createTradk({ ..., plugins: { smsLog: log } });
 *
 *   await tradk.plugins.smsLog.actions.listSentSms({ reference: `order:${id}` });
 */
export function smsLog({
  keepText = { days: 30 },
  keepEntries = { days: 365 },
}: SmsLogOptions = {}): typeof plugin & SmsLog {
  const log: SmsLog = {
    wasSent: (id) => isSaved(id),

    async save(sms) {
      await saveSms({ sms, keepText: sms.keepText ?? keepText });
      await cleanUp(keepEntries);
    },
  };

  // A new function, not to change `plugin` itself
  return Object.assign(() => plugin(undefined as never), log);
}

/** The SMS is saved already, so a failure here is only logged. */
async function cleanUp(keepEntries: KeepEntries): Promise<void> {
  try {
    await removeExpired({ keepEntries });
  } catch (error) {
    console.error("Expired SMS weren't removed from the log.", error);
  }
}

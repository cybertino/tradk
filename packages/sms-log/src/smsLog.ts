import { definePlugin } from '@tradk/framework';
import type { KeepText, SmsLog } from '@tradk/sms';

import { listSentSms } from './actions/listSentSms.js';
import { isSent } from './internal/isSent.js';
import { loadJob } from './internal/loadJob.js';
import { removeExpired, type KeepEntries } from './internal/removeExpired.js';
import { saveFailure } from './internal/saveFailure.js';
import { saveSms } from './internal/saveSms.js';
import { startRetry } from './internal/startRetry.js';
import migrations from './migrations/index.js';
import { SentMessages, SmsFailures } from './tables/index.js';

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
  tables: { SentMessages, SmsFailures },
  actions: { listSentSms },
  migrations,
}));

/**
 * Remembers the SMS the app sends, and why some couldn't be sent. It's both the texter's log and a plugin:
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
    wasSent: (id) => isSent(id),
    loadJob: (id) => loadJob(id),
    startRetry: (id) => startRetry(id),

    async save(sms) {
      await saveSms({ sms, keepText: sms.keepText ?? keepText });
      await cleanUp(keepEntries);
    },

    async saveFailure(sms) {
      await saveFailure({ sms, keepText: sms.keepText ?? keepText });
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

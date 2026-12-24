import type { EmailLog, KeepContent } from '@tradk/email';
import { definePlugin } from '@tradk/framework';

import { getSentEmail } from './actions/getSentEmail.js';
import { listSentEmails } from './actions/listSentEmails.js';
import { isSent } from './internal/isSent.js';
import { loadEmail } from './internal/loadEmail.js';
import { loadJob } from './internal/loadJob.js';
import { removeExpired, type KeepEntries } from './internal/removeExpired.js';
import { saveEmail } from './internal/saveEmail.js';
import { saveFailure } from './internal/saveFailure.js';
import { startRetry } from './internal/startRetry.js';
import migrations from './migrations/index.js';
import { EmailContents, EmailFailures, SentEmails } from './tables/index.js';

export interface EmailLogOptions {
  /**
   * How long to keep what an email said, and its payload. 30 days by default.
   * An email can have its own: `defineEmail({ keepContent })`. Applies to
   * emails sent from now on.
   */
  keepContent?: KeepContent;
  /**
   * How long to keep that an email was sent: to whom, when and its subject.
   * 365 days by default. After that its content goes too.
   */
  keepEntries?: KeepEntries;
}

const plugin = definePlugin(() => ({
  name: 'emailLog',
  tables: { SentEmails, EmailContents, EmailFailures },
  actions: { listSentEmails, getSentEmail },
  migrations,
}));

/**
 * Remembers the emails the app sends, and why some couldn't be sent. It's both the mailer's log and a plugin:
 *
 *   export const log = emailLog({ keepContent: { days: 30 } });
 *
 *   createMailer({ ..., log });
 *   createTradk({ ..., plugins: { emailLog: log } });
 *
 *   await tradk.plugins.emailLog.actions.listSentEmails({ reference: `order:${id}` });
 */
export function emailLog({
  keepContent = { days: 30 },
  keepEntries = { days: 365 },
}: EmailLogOptions = {}): typeof plugin & EmailLog {
  const log: EmailLog = {
    wasSent: (id) => isSent(id),
    load: (id) => loadEmail(id),
    loadJob: (id) => loadJob(id),
    startRetry: (id) => startRetry(id),

    async save(email) {
      await saveEmail({
        email,
        keepContent: email.keepContent ?? keepContent,
      });

      await cleanUp(keepEntries);
    },

    async saveFailure(email) {
      await saveFailure({
        email,
        keepContent: email.keepContent ?? keepContent,
      });

      await cleanUp(keepEntries);
    },
  };

  // A new function, not to change `plugin` itself
  return Object.assign(() => plugin(undefined as never), log);
}

/** The email is saved already, so a failure here is only logged. */
async function cleanUp(keepEntries: KeepEntries): Promise<void> {
  try {
    await removeExpired({ keepEntries });
  } catch (error) {
    console.error("Expired emails weren't removed from the log.", error);
  }
}

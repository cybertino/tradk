import type { EmailLog, KeepContent } from '@tradk/email';
import { definePlugin } from '@tradk/framework';

import { getSentEmail } from './actions/getSentEmail.js';
import { listSentEmails } from './actions/listSentEmails.js';
import { isSaved } from './internal/isSaved.js';
import { loadEmail } from './internal/loadEmail.js';
import { removeExpired, type KeepEntries } from './internal/removeExpired.js';
import { saveEmail } from './internal/saveEmail.js';
import migrations from './migrations/index.js';
import { EmailContents, SentEmails } from './tables/index.js';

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
  tables: { SentEmails, EmailContents },
  actions: { listSentEmails, getSentEmail },
  migrations,
}));

/**
 * Remembers the emails the app sends. It's both the mailer's log and a plugin:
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
    wasSent: (id) => isSaved(id),
    load: (id) => loadEmail(id),

    async save(email) {
      await saveEmail({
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

import { createMailer, logEmails } from '@tradk/email';
import { emailLog } from '@tradk/email-log';
import { useSmtp } from '@tradk/email-smtp';

import { orderConfirmation } from '../emails/orderConfirmation.ts';

const smtpUrl = process.env.SMTP_URL;

/** The emails that were sent, also a plugin of the app. */
export const sentEmails = emailLog();

/** Sends the shop's emails. Without a mail server it only logs them. */
export const mailer = createMailer({
  from: process.env.EMAIL_FROM ?? 'Demo shop <orders@example.com>',
  transport: smtpUrl ? useSmtp({ url: smtpUrl }) : logEmails(),
  emails: { orderConfirmation },
  log: sentEmails,
});

import { createMailer } from '@tradk/email';
import { emailLog } from '@tradk/email-log';

import { orderConfirmation } from '../emails/orderConfirmation.ts';
import { emailTransport } from './emailTransport.ts';

/** The emails that were sent, also a plugin of the app. */
export const sentEmails = emailLog();

/** Sends the shop's emails, in development only to the addresses in `EMAIL_ONLY_TO` if it's set. */
export const mailer = createMailer({
  from: process.env.EMAIL_FROM ?? 'Demo shop <orders@example.com>',
  transport: emailTransport(),
  emails: { orderConfirmation },
  onlyTo: process.env.EMAIL_ONLY_TO?.split(','),
  log: sentEmails,
});

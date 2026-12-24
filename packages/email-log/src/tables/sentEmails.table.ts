import {
  index,
  integer,
  json,
  now,
  string,
  Table,
  text,
  timestamp,
} from '@tradk/db';
import type { LoggedAttachment } from '@tradk/email';

/** Why an email's content isn't there. */
export type MissingReason = 'expired' | 'not_kept';

/** `retrying`: it failed, and will be tried again. `failed`: it won't, unless someone asks to. */
export type EmailStatus = 'sent' | 'retrying' | 'failed';

/** An email that was sent, or couldn't be: small, so that they can be kept for long. */
export class SentEmails extends Table('emails') {
  /** The job's. */
  id = string().primaryKey();
  /** In `createMailer({ emails })`, e.g. `orderConfirmation`. */
  name = string().notNull();

  status = string().$type<EmailStatus>().notNull().default('sent');
  /** How many there were, with the one that sent it. */
  attempts = integer().notNull().default(1);

  /** Empty, as the subject, if it failed before that was known. */
  recipient = text();
  subject = text();
  /** What it's about, e.g. `order:42`. */
  reference = text();

  /** The files that went with it, which aren't kept. Empty if there were none. */
  attachments = json().$type<LoggedAttachment[]>();

  /** What the service that sent it calls it. Empty if it didn't say, e.g. a mail server. */
  providerId = text();

  /** Or when it was last tried, if it isn't sent. */
  sentAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** Where its content is: `database` for `EmailContents`. Empty if there's none. */
  storage = string();
  missingReason = string().$type<MissingReason>();

  protected constraints() {
    return [
      index([this.recipient, this.sentAt]),
      index([this.reference, this.sentAt]),
      index([this.status, this.sentAt]),
      index(this.sentAt),
    ];
  }
}

import { index, now, string, Table, text, timestamp } from '@tradk/db';

/** Why an email's content isn't there. */
export type MissingReason = 'expired' | 'not_kept';

/** An email that was sent: small, so that they can be kept for long. */
export class SentEmails extends Table('emails') {
  /** The job's. */
  id = string().primaryKey();
  /** In `createMailer({ emails })`, e.g. `orderConfirmation`. */
  name = string().notNull();

  recipient = text().notNull();
  subject = text().notNull();
  /** What it's about, e.g. `order:42`. */
  reference = text();

  /** What the service that sent it calls it. Empty if it didn't say, e.g. a mail server. */
  providerId = text();

  sentAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** Where its content is: `database` for `EmailContents`. Empty if there's none. */
  storage = string();
  missingReason = string().$type<MissingReason>();

  protected constraints() {
    return [
      index([this.recipient, this.sentAt]),
      index([this.reference, this.sentAt]),
      index(this.sentAt),
    ];
  }
}

import { index, integer, now, string, Table, text, timestamp } from '@tradk/db';

/** Why an SMS's text isn't there. */
export type MissingReason = 'expired' | 'not_kept';

/** An SMS that was sent. */
export class SentMessages extends Table('messages') {
  /** The job's. */
  id = string().primaryKey();
  /** In `createTexter({ messages })`, e.g. `orderReceived`. */
  name = string().notNull();

  /** With the country's code: `+61412345678`. */
  recipient = string().notNull();
  /** What it's about, e.g. `order:42`. */
  reference = text();

  /** How many parts it was sent in: each is paid for. */
  parts = integer().notNull();
  /** What the provider calls it. Empty if it didn't say. */
  providerId = text();

  sentAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** What it said, while that's kept. */
  text = text();
  /** When the text goes. Empty: kept for good, or there's none. */
  textExpiresAt = timestamp({ withTimezone: true });
  missingReason = string().$type<MissingReason>();

  protected constraints() {
    return [
      index([this.recipient, this.sentAt]),
      index([this.reference, this.sentAt]),
      index(this.sentAt),
      index(this.textExpiresAt),
    ];
  }
}

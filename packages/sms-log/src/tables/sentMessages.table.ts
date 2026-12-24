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

/** Why an SMS's text isn't there. */
export type MissingReason = 'expired' | 'not_kept';

/** `retrying`: it failed, and will be tried again. `failed`: it won't, unless someone asks to. */
export type SmsStatus = 'sent' | 'retrying' | 'failed';

/** An SMS that was sent, or couldn't be. */
export class SentMessages extends Table('messages') {
  /** The job's. */
  id = string().primaryKey();
  /** In `createTexter({ messages })`, e.g. `orderReceived`. */
  name = string().notNull();

  status = string().$type<SmsStatus>().notNull().default('sent');
  /** How many there were, with the one that sent it. */
  attempts = integer().notNull().default(1);

  /**
   * With the country's code: `+61412345678`. As it's written, if it isn't a
   * mobile number. Empty if it failed before it was known.
   */
  recipient = string();
  /** What it's about, e.g. `order:42`. */
  reference = text();

  /** How many parts it was sent in: each is paid for. Empty if it isn't sent. */
  parts = integer();
  /** What the provider calls it. Empty if it didn't say. */
  providerId = text();

  /** Or when it was last tried, if it isn't sent. */
  sentAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** What it said, while that's kept. */
  text = text();
  /** What its job was given, to try it again. Empty once it's sent. */
  payload = json();
  /** When the text and the payload go. Empty: kept for good, or there's none. */
  textExpiresAt = timestamp({ withTimezone: true });
  missingReason = string().$type<MissingReason>();

  protected constraints() {
    return [
      index([this.recipient, this.sentAt]),
      index([this.reference, this.sentAt]),
      index([this.status, this.sentAt]),
      index(this.sentAt),
      index(this.textExpiresAt),
    ];
  }
}

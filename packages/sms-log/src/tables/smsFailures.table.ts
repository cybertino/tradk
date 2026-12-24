import {
  index,
  integer,
  now,
  randomUuid,
  string,
  Table,
  text,
  timestamp,
  uuid,
} from '@tradk/db';

import { SentMessages } from './sentMessages.table.js';

/** Loading the SMS, understanding the phone number, or sending it. */
export type FailureStage = 'preparing' | 'number' | 'sending';

/** Each attempt that didn't send an SMS, and why. They're kept once it's sent. */
export class SmsFailures extends Table('sms_failures') {
  id = uuid().primaryKey().default(randomUuid());
  smsId = string()
    .notNull()
    .references(() => SentMessages, { onDelete: 'cascade' });

  /** Which one it was, from 1. */
  attempt = integer().notNull();
  failedAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** The transport's name, e.g. `aws`. */
  transport = text().notNull();
  stage = string().$type<FailureStage>().notNull();

  /** The error's, e.g. `ValidationException`. */
  code = text();
  /** Empty, as the stack, if the SMS's text isn't kept: they may have some of it. */
  message = text();
  stack = text();

  protected constraints() {
    return [index([this.smsId, this.attempt]), index(this.failedAt)];
  }
}

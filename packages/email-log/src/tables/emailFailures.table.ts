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

import { SentEmails } from './sentEmails.table.js';

/** Loading and rendering the email, or sending it. */
export type FailureStage = 'preparing' | 'sending';

/** Each attempt that didn't send an email, and why. They're kept once it's sent. */
export class EmailFailures extends Table('email_failures') {
  id = uuid().primaryKey().default(randomUuid());
  emailId = string()
    .notNull()
    .references(() => SentEmails, { onDelete: 'cascade' });

  /** Which one it was, from 1. */
  attempt = integer().notNull();
  failedAt = timestamp({ withTimezone: true }).notNull().default(now());

  /** The transport's name, e.g. `ses`. */
  transport = text().notNull();
  stage = string().$type<FailureStage>().notNull();

  /** The error's, e.g. `MessageRejected`. */
  code = text();
  /** Empty, as the stack, if the email's content isn't kept: they may have some of it. */
  message = text();
  stack = text();

  protected constraints() {
    return [index([this.emailId, this.attempt]), index(this.failedAt)];
  }
}

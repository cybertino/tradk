import { index, json, string, Table, text, timestamp } from '@tradk/db';

import { SentEmails } from './sentEmails.table.js';

/** What the emails said, and what they were made from. Has no row for an email whose content isn't kept here. */
export class EmailContents extends Table('email_contents') {
  emailId = string()
    .primaryKey()
    .references(() => SentEmails, { onDelete: 'cascade' });

  /** What the job was given. */
  payload = json();
  html = text().notNull();
  text = text().notNull();

  /** Empty: kept for good. */
  expiresAt = timestamp({ withTimezone: true });

  protected constraints() {
    return [index(this.expiresAt)];
  }
}

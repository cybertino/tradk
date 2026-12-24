import { index, json, string, Table, text, timestamp } from '@tradk/db';

import { SentEmails } from './sentEmails.table.js';

/** What the emails said, and what they were made from. Of those that aren't sent, only the latter. Has no row for an email whose content isn't kept here. */
export class EmailContents extends Table('email_contents') {
  emailId = string()
    .primaryKey()
    .references(() => SentEmails, { onDelete: 'cascade' });

  /** What the job was given. */
  payload = json();
  /** The job to run again. Empty once it's sent. */
  job = string();
  html = text();
  text = text();

  /** Empty: kept for good. */
  expiresAt = timestamp({ withTimezone: true });

  protected constraints() {
    return [index(this.expiresAt)];
  }
}

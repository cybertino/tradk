import type { EmailMessage } from './transport.js';

/** How long to keep what an email said: some days, for good, or not at all. */
export type KeepContent = { days: number } | 'forever' | false;

/** An email that was just sent. */
export interface SentEmail {
  /** The job's, so it's the same if the email is sent again. */
  id: string;
  /** The email's name in `createMailer({ emails })`. */
  name: string;
  payload: unknown;
  message: EmailMessage;
  /** What it's about, e.g. `order:42`. */
  reference: string | undefined;
  /** The email's own setting, instead of the log's. */
  keepContent: KeepContent | undefined;
}

/** Remembers the emails that were sent, e.g. `@tradk/email-log`. Both run in a context. */
export interface EmailLog {
  wasSent(id: string): Promise<boolean>;
  save(email: SentEmail): Promise<void>;
}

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
  /** The id that the service gave it, if it did. */
  providerId: string | undefined;
  /** What it's about, e.g. `order:42`. */
  reference: string | undefined;
  /** The email's own setting, instead of the log's. */
  keepContent: KeepContent | undefined;
}

/** An email that the log has, with what it said. */
export interface LoggedEmail {
  name: string;
  payload: unknown;
  reference: string | undefined;
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Remembers the emails that were sent, e.g. `@tradk/email-log`. Runs in a context. */
export interface EmailLog {
  wasSent(id: string): Promise<boolean>;
  save(email: SentEmail): Promise<void>;
  /** For sending it again. `undefined` if it doesn't have the email, or not what it said. */
  load(id: string): Promise<LoggedEmail | undefined>;
}

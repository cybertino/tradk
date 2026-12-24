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

/** What the log knows about a file that went with an email. */
export interface LoggedAttachment {
  filename: string;
  /** In bytes. */
  size: number;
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
  /** Without their content. */
  attachments: LoggedAttachment[];
}

/** One of the mailer's jobs, to run it again. */
export interface EmailJob {
  name: string;
  payload: unknown;
}

/** An attempt that didn't send an email. */
export interface FailedEmail {
  /** The same for all attempts, and once it's sent. */
  id: string;
  /** The email's name in `createMailer({ emails })`. */
  name: string;
  job: EmailJob;
  /** Missing if it failed before that was known, as is the subject. */
  to: string | undefined;
  subject: string | undefined;
  reference: string | undefined;
  /** The transport's name. */
  transport: string;
  /** Loading and rendering it, or sending it. */
  stage: 'preparing' | 'sending';
  error: unknown;
  /** Whether it will be tried again by itself. */
  willRetry: boolean;
  /**
   * There was no reason to send it, e.g. it has no address. That only matters
   * if the log has an earlier attempt, which isn't tried again now.
   */
  skipped: boolean;
  /** The email's own setting, instead of the log's. */
  keepContent: KeepContent | undefined;
}

/** Remembers the emails that were sent, and those that couldn't be, e.g. `@tradk/email-log`. Runs in a context. */
export interface EmailLog {
  wasSent(id: string): Promise<boolean>;
  save(email: SentEmail): Promise<void>;
  /** For sending it again. `undefined` if it doesn't have the email, or not what it said. */
  load(id: string): Promise<LoggedEmail | undefined>;
  saveFailure(email: FailedEmail): Promise<void>;
  /**
   * Marks an email that failed as one that will be tried again. `false` if it
   * didn't fail, or the log doesn't have its job.
   */
  startRetry(id: string): Promise<boolean>;
  /** The job of an email that isn't sent. */
  loadJob(id: string): Promise<EmailJob | undefined>;
}

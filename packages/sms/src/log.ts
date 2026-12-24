import type { SmsMessage } from './transport.js';

/** How long to keep what an SMS said: some days, for good, or not at all. */
export type KeepText = { days: number } | 'forever' | false;

/** An SMS that was just sent. */
export interface SentSms {
  /** The job's, so it's the same if the job runs again. */
  id: string;
  /** The SMS's name in `createTexter({ messages })`. */
  name: string;
  message: SmsMessage;
  /** How many parts it was sent in: each is paid for. */
  parts: number;
  /** The id that the provider gave it, if it did. */
  providerId: string | undefined;
  /** What it's about, e.g. `order:42`. */
  reference: string | undefined;
  /** The SMS's own setting, instead of the log's. */
  keepText: KeepText | undefined;
}

/** One of the texter's jobs, to run it again. */
export interface SmsJob {
  name: string;
  payload: unknown;
}

/** An attempt that didn't send an SMS. */
export interface FailedSms {
  /** The same for all attempts, and once it's sent. */
  id: string;
  /** The SMS's name in `createTexter({ messages })`, and its job's. */
  name: string;
  payload: unknown;
  /** Missing if it failed before that was known. As it's written, if it isn't a mobile number. */
  to: string | undefined;
  /** Missing if it failed before that was known. */
  text: string | undefined;
  reference: string | undefined;
  /** The transport's name. */
  transport: string;
  /** Loading it, understanding the phone number, or sending it. */
  stage: 'preparing' | 'number' | 'sending';
  error: unknown;
  /** Whether it will be tried again by itself. */
  willRetry: boolean;
  /**
   * There was no reason to send it, e.g. it has no phone. That only matters if
   * the log has an earlier attempt, which isn't tried again now.
   */
  skipped: boolean;
  /** The SMS's own setting, instead of the log's. */
  keepText: KeepText | undefined;
}

/** Remembers the SMS that were sent, and those that couldn't be, e.g. `@tradk/sms-log`. Runs in a context. */
export interface SmsLog {
  wasSent(id: string): Promise<boolean>;
  save(sms: SentSms): Promise<void>;
  saveFailure(sms: FailedSms): Promise<void>;
  /**
   * Marks an SMS that failed as one that will be tried again. `false` if it
   * didn't fail, or the log doesn't have its payload.
   */
  startRetry(id: string): Promise<boolean>;
  /** The job of an SMS that isn't sent. */
  loadJob(id: string): Promise<SmsJob | undefined>;
}

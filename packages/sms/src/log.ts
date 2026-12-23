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

/** Remembers the SMS that were sent, e.g. `@tradk/sms-log`. Runs in a context. */
export interface SmsLog {
  wasSent(id: string): Promise<boolean>;
  save(sms: SentSms): Promise<void>;
}

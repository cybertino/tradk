import { defineJob, type Job } from '@tradk/framework';

import { deliver } from './deliver.js';
import type { SmsLog } from './log.js';
import { phoneNumber, type CountryCode } from './phoneNumber.js';
import type { Sms, SmsPayload } from './sms.js';
import type { SmsTransport } from './transport.js';

export type SmsMessages = Record<string, Sms>;

export interface TexterOptions<M extends SmsMessages> {
  /**
   * Who the SMS are from: a name or a number that the provider knows. In many
   * countries a name has to be registered. Without it the provider chooses.
   */
  from?: string;
  /** Where numbers without a country's code are from, e.g. `AU`. Without it they get no SMS. */
  country?: CountryCode;
  transport: SmsTransport;
  messages: M;
  /**
   * For development: only these numbers get SMS. Those to others are logged
   * instead, e.g. to customers in a copy of the shop's database.
   */
  onlyTo?: string[];
  /** Remembers the SMS its jobs send. Nothing does by default. */
  log?: SmsLog;
}

/** A job for each SMS, by its name: what `enqueue()` takes. */
export type SmsJobs<M extends SmsMessages> = {
  [K in keyof M]: Job<SmsPayload<M[K]>>;
};

export interface Texter<M extends SmsMessages = SmsMessages> {
  /** For the app's `createTradk({ jobs })`. */
  readonly jobs: SmsJobs<M>;
  /**
   * A phone as SMS are sent to it and as the log has it: `+61412345678` for
   * `0412 345 678`. `undefined` if it isn't a mobile number.
   */
  numberOf(phone: string): string | undefined;
}

/**
 * Sends the app's SMS, each as a job:
 *
 *   export const texter = createTexter({
 *     from: 'MYSHOP',
 *     country: 'AU',
 *     transport: useAwsSms({ region }),
 *     messages: { orderReceived },
 *   });
 *
 *   createTradk({ ..., jobs: { ...mailer.jobs, ...texter.jobs } });
 *
 *   await enqueue(texter.jobs.orderReceived, { orderId });
 */
export function createTexter<M extends SmsMessages>(
  options: TexterOptions<M>,
): Texter<M> {
  const numberOf = (phone: string) => phoneNumber(phone, options.country);

  const jobs = Object.entries(options.messages).map(([name, sms]) => [
    name,
    defineJob(
      (context, payload, run) =>
        deliver(options, numberOf, { context, name, payload, id: run.id }),
      sms.job,
    ),
  ]);

  return { jobs: Object.fromEntries(jobs) as SmsJobs<M>, numberOf };
}

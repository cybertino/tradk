import {
  ActionError,
  defineAction,
  defineJob,
  enqueue,
  type Job,
} from '@tradk/framework';

import { deliver, deliverFailed } from './deliver.js';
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

/** The job's payload. */
export interface RetrySmsInput {
  /** In the log. */
  smsId: string;
}

export interface Texter<M extends SmsMessages = SmsMessages> {
  /** For the app's `createTradk({ jobs })`. */
  readonly jobs: SmsJobs<M> & { retrySms: Job<RetrySmsInput> };
  /**
   * A phone as SMS are sent to it and as the log has it: `+61412345678` for
   * `0412 345 678`. `undefined` if it isn't a mobile number.
   */
  numberOf(phone: string): string | undefined;
  /**
   * Queues an SMS that couldn't be sent, by its id in the log. It's loaded
   * again, so it has e.g. a phone that was corrected. Call it in a context.
   * Fails with `SMS_NOT_FAILED` if the log has no such SMS that failed, or not
   * what it needs.
   */
  retry(smsId: string): Promise<void>;
}

interface RetryInput {
  log: SmsLog | undefined;
  job: Job<RetrySmsInput>;
  smsId: string;
}

/** As an action, so the log doesn't say it will be tried if it isn't queued. */
const retrySms = defineAction(
  async (_context, { log, job, smsId }: RetryInput) => {
    if (!(await log?.startRetry(smsId))) {
      throw new ActionError(
        'SMS_NOT_FAILED',
        `The log has no SMS "${smsId}" that failed and can be tried again.`,
      );
    }

    await enqueue(job, { smsId });
  },
);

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
  const { country, messages, log } = options;

  if (Object.hasOwn(messages, 'retrySms')) {
    throw new Error('An SMS can\'t be named "retrySms".');
  }

  const numberOf = (phone: string) => phoneNumber(phone, country);

  const jobs = Object.entries(messages).map(([name, sms]) => [
    name,
    defineJob(
      (context, payload, run) =>
        deliver(options, numberOf, context, { name, payload }, run),
      sms.job,
    ),
  ]);

  const retryJob = defineJob((context, { smsId }: RetrySmsInput, run) =>
    deliverFailed(options, numberOf, context, smsId, run),
  );

  return {
    jobs: {
      ...(Object.fromEntries(jobs) as SmsJobs<M>),
      retrySms: retryJob,
    },
    numberOf,
    retry: (smsId) => retrySms({ log, job: retryJob, smsId }),
  };
}

import {
  ActionError,
  defineAction,
  defineJob,
  enqueue,
  type Job,
  type JobRun,
} from '@tradk/framework';

import { deliver, deliverAgain } from './deliver.js';
import type { Email, EmailPayload } from './email.js';
import type { EmailLog } from './log.js';
import { isAllowed } from './onlyTo.js';
import { renderEmail, type RenderedEmail } from './render.js';
import type { EmailMessage, EmailTransport } from './transport.js';

export type Emails = Record<string, Email>;

export interface MailerOptions<E extends Emails> {
  /** Who the emails are from, e.g. `Shop <orders@example.com>`. */
  from: string;
  transport: EmailTransport;
  emails: E;
  /**
   * For development: only these addresses get emails. Those to others are
   * logged instead, e.g. to customers in a copy of the shop's database.
   */
  onlyTo?: string[];
  /** Remembers the emails its jobs send. Nothing does by default. */
  log?: EmailLog;
}

/** A job for each email, by the email's name: what `enqueue()` takes. */
export type EmailJobs<E extends Emails> = {
  [K in keyof E]: Job<EmailPayload<E[K]>>;
};

export interface ResendEmailInput {
  /** Of the email in the log. */
  emailId: string;
  /** Its own address by default. */
  to?: string;
}

export interface Mailer<E extends Emails = Emails> {
  readonly emails: E;
  readonly transport: EmailTransport;
  /** For the app's `createTradk({ jobs })`. */
  readonly jobs: EmailJobs<E> & { resendEmail: Job<ResendEmailInput> };
  /** What the email's template shows for a payload. Call it in a context. */
  load(name: keyof E, payload: unknown): Promise<object | undefined>;
  render(name: keyof E, data: object): Promise<RenderedEmail>;
  /** Fails if `onlyTo` doesn't have the address. */
  send(message: Omit<EmailMessage, 'from'>): Promise<void>;
  /**
   * Queues an email that the log has, to be sent again as it was. Call it in a
   * context. Fails with `EMAIL_NOT_KEPT` if the log doesn't have what it said.
   */
  resend(input: ResendEmailInput): Promise<void>;
}

/** As an action, for the context, which `load` takes as actions do. */
const loadEmail = defineAction(
  async (context, { email, payload }: { email: Email; payload: unknown }) =>
    (await email.load(context, payload)) as object | undefined,
);

/**
 * Sends the app's emails, each as a job:
 *
 *   export const mailer = createMailer({
 *     from: 'Shop <orders@example.com>',
 *     transport: useSmtp({ url }),
 *     emails: { orderConfirmation },
 *   });
 *
 *   createTradk({ ..., jobs: { ...mailer.jobs } });
 *
 *   await enqueue(mailer.jobs.orderConfirmation, { orderId });
 *
 * Loading, rendering and sending are apart, so they can also run in different
 * places: e.g. a cloud function that only sends what the worker rendered.
 */
export function createMailer<E extends Emails>(
  options: MailerOptions<E>,
): Mailer<E> {
  const { from, transport, emails, onlyTo, log } = options;

  checkNames(emails);

  const mailer: Mailer<E> = {
    emails,
    transport,
    jobs: {
      ...emailJobs(emails, (name, payload, run) =>
        deliver(options, mailer, name, payload, run),
      ),
      resendEmail: defineJob((_context, input: ResendEmailInput, run) =>
        deliverAgain(options, input, run),
      ),
    },
    load: (name, payload) => loadEmail({ email: emails[name]!, payload }),
    render: (name, data) => renderEmail(emails[name]!, data),

    async send(message) {
      if (!isAllowed(onlyTo, message.to)) {
        throw new Error(
          `The mailer's \`onlyTo\` doesn't have "${message.to}".`,
        );
      }

      await transport.send({ ...message, from });
    },

    async resend(input) {
      if (!(await log?.load(input.emailId))) {
        throw new ActionError(
          'EMAIL_NOT_KEPT',
          `The log doesn't have what the email "${input.emailId}" said.`,
        );
      }

      await enqueue(mailer.jobs.resendEmail, input);
    },
  };

  return mailer;
}

/** The jobs are named as the emails, next to the mailer's own. */
function checkNames(emails: Emails): void {
  if (Object.hasOwn(emails, 'resendEmail')) {
    throw new Error('An email can\'t be named "resendEmail".');
  }
}

function emailJobs<E extends Emails>(
  emails: E,
  deliverEmail: (name: string, payload: unknown, run: JobRun) => Promise<void>,
): EmailJobs<E> {
  const jobs = Object.entries(emails).map(([name, email]) => [
    name,
    defineJob(
      (_context, payload, run) => deliverEmail(name, payload, run),
      email.job,
    ),
  ]);

  return Object.fromEntries(jobs) as EmailJobs<E>;
}

import {
  defineAction,
  defineJob,
  type Job,
  type JobRun,
} from '@tradk/framework';

import type { Email, EmailPayload } from './email.js';
import { renderEmail, type RenderedEmail } from './render.js';
import type { EmailMessage, EmailTransport } from './transport.js';

export type Emails = Record<string, Email>;

export interface MailerOptions<E extends Emails> {
  /** Who the emails are from, e.g. `Shop <orders@example.com>`. */
  from: string;
  transport: EmailTransport;
  emails: E;
}

/** A job for each email, by the email's name: what `enqueue()` takes. */
export type EmailJobs<E extends Emails> = {
  [K in keyof E]: Job<EmailPayload<E[K]>>;
};

export interface Mailer<E extends Emails = Emails> {
  readonly emails: E;
  readonly transport: EmailTransport;
  /** For the app's `createTradk({ jobs })`. */
  readonly jobs: EmailJobs<E>;
  /** What the email's template shows for a payload. Call it in a context. */
  load(name: keyof E, payload: unknown): Promise<object | undefined>;
  render(name: keyof E, data: object): Promise<RenderedEmail>;
  send(message: Omit<EmailMessage, 'from'>): Promise<void>;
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
export function createMailer<E extends Emails>({
  from,
  transport,
  emails,
}: MailerOptions<E>): Mailer<E> {
  const mailer: Mailer<E> = {
    emails,
    transport,
    jobs: emailJobs(emails, (name, payload, run) =>
      deliver(mailer, name, payload, run),
    ),
    load: (name, payload) => loadEmail({ email: emails[name]!, payload }),
    render: (name, data) => renderEmail(emails[name]!, data),
    send: (message) => transport.send({ ...message, from }),
  };

  return mailer;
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

async function deliver(
  mailer: Mailer<any>,
  name: string,
  payload: unknown,
  { id }: JobRun,
): Promise<void> {
  const data = await mailer.load(name, payload);

  if (!data) {
    return;
  }

  const { to, ...email } = await mailer.render(name, data);

  if (!to) {
    return;
  }

  await mailer.send({ id, to, ...email });
}

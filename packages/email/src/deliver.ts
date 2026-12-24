import type { JobRun } from '@tradk/framework';

import type {
  EmailJob,
  EmailLog,
  FailedEmail,
  LoggedEmail,
  SentEmail,
} from './log.js';
import { logEmails } from './logEmails.js';
import type {
  Emails,
  Mailer,
  MailerOptions,
  ResendEmailInput,
} from './mailer.js';
import { isAllowed } from './onlyTo.js';
import { Skipped } from './skipped.js';
import type { EmailAttachment } from './transport.js';

type Options = MailerOptions<Emails>;

/** An email that can be sent. */
type ReadyEmail = Omit<LoggedEmail, 'attachments'> & {
  attachments: EmailAttachment[];
};

/** What's known about an email before it's ready. */
type Delivery = Pick<FailedEmail, 'id' | 'name' | 'job' | 'reference'> & {
  willRetry: boolean;
};

/** Loads, renders and sends an email, unless the log has it. */
export async function deliver(
  options: Options,
  mailer: Mailer<any>,
  job: EmailJob,
  { id, lastAttempt }: JobRun,
): Promise<void> {
  const { name, payload } = job;

  await deliverOnce(
    options,
    {
      id,
      name,
      job,
      reference: referenceOf(options, job),
      willRetry: !lastAttempt,
    },
    () => prepare(options, mailer, name, payload),
  );
}

/** Sends what the log has, which gets an entry for this one too. */
export async function deliverAgain(
  options: Options,
  input: ResendEmailInput,
  { id, lastAttempt }: JobRun,
): Promise<void> {
  const email = await options.log?.load(input.emailId);

  await deliverOnce(
    options,
    {
      id,
      name: email?.name ?? 'resendEmail',
      job: { name: 'resendEmail', payload: input },
      reference: email?.reference,
      willRetry: !lastAttempt,
    },
    async () => {
      if (!email) {
        throw new Error(
          `The log doesn't have what the email "${input.emailId}" said.`,
        );
      }

      return {
        ...email,
        to: input.to ?? email.to,
        attachments: await attachAgain(options, email),
      };
    },
  );
}

/** Runs the job of an email that failed. It keeps its entry in the log. */
export async function deliverFailed(
  options: Options,
  mailer: Mailer<any>,
  emailId: string,
  jobRun: JobRun,
): Promise<void> {
  const job = await options.log?.loadJob(emailId);
  const run = { ...jobRun, id: emailId };

  if (!job) {
    // It's sent by now, or what it needs has expired
    console.warn(`The email "${emailId}" can't be tried again.`);

    return;
  }

  if (job.name === 'resendEmail') {
    await deliverAgain(options, job.payload as ResendEmailInput, run);

    return;
  }

  await deliver(options, mailer, job, run);
}

async function deliverOnce(
  options: Options,
  delivery: Delivery,
  load: () => Promise<ReadyEmail>,
): Promise<void> {
  if (await wasSent(options.log, delivery.id)) {
    return;
  }

  const email = await attempt(options, delivery, 'preparing', undefined, load);

  if (email) {
    await attempt(options, delivery, 'sending', email, () =>
      send(options, delivery.id, email),
    );
  }
}

/** Does a part of the delivery. If it fails, that's saved in the log first. */
async function attempt<T>(
  options: Options,
  { willRetry, ...delivery }: Delivery,
  stage: FailedEmail['stage'],
  email: ReadyEmail | undefined,
  run: () => Promise<T>,
): Promise<T | undefined> {
  try {
    return await run();
  } catch (error) {
    const skipped = error instanceof Skipped;

    await saveFailure(options.log, {
      ...delivery,
      to: email?.to,
      subject: email?.subject,
      transport: options.transport.name,
      stage,
      error,
      willRetry: willRetry && !skipped,
      skipped,
      keepContent: options.emails[delivery.name]?.keepContent,
    });

    if (skipped) {
      return undefined;
    }

    throw error;
  }
}

async function prepare(
  options: Options,
  mailer: Mailer<any>,
  name: string,
  payload: unknown,
): Promise<ReadyEmail> {
  if (!options.emails[name]) {
    throw new Error(`The app has no email "${name}" anymore.`);
  }

  const data = await mailer.load(name, payload);

  if (!data) {
    throw new Skipped('NOTHING_TO_SEND', 'There was nothing to send.');
  }

  const { to, ...content } = await mailer.render(name, data);

  if (!to) {
    throw new Skipped('NO_ADDRESS', 'There was no address to send it to.');
  }

  const reference = referenceOf(options, { name, payload });

  const attachments = await attach(options, { name, payload });

  return { name, payload, reference, to, ...content, attachments };
}

async function attach(
  { emails }: Options,
  { name, payload }: EmailJob,
): Promise<EmailAttachment[]> {
  return (await emails[name]?.attachments?.(payload)) ?? [];
}

/** The log only knows which files there were. Without them, the email isn't what it was. */
async function attachAgain(
  options: Options,
  email: LoggedEmail,
): Promise<EmailAttachment[]> {
  const attachments = await attach(options, email);

  if (attachments.length === 0 && email.attachments.length > 0) {
    throw new Error(
      `The app doesn't make the attachments of the email "${email.name}" anymore.`,
    );
  }

  return attachments;
}

async function send(
  { from, transport, emails, onlyTo, log }: Options,
  id: string,
  { name, payload, reference, attachments, ...content }: ReadyEmail,
): Promise<void> {
  const message = {
    id,
    from,
    ...content,
    ...(attachments.length > 0 && { attachments }),
  };

  if (!isAllowed(onlyTo, message.to)) {
    console.log("Not sent, as the mailer's `onlyTo` doesn't have the address:");
    await logEmails().send(message);

    throw new Skipped(
      'NOT_IN_ONLY_TO',
      "The mailer's `onlyTo` doesn't have the address.",
    );
  }

  const receipt = await transport.send(message);

  await save(log, {
    id,
    name,
    payload,
    message,
    providerId: receipt?.providerId,
    reference,
    // The app may not have the email anymore, if it's sent again
    keepContent: emails[name]?.keepContent,
  });
}

/** An email is better sent without its reference than not at all. */
function referenceOf(
  { emails }: Options,
  { name, payload }: EmailJob,
): string | undefined {
  try {
    return emails[name]?.reference?.(payload);
  } catch (error) {
    console.error(`The email "${name}" has no reference, as it failed.`, error);

    return undefined;
  }
}

/** If the log can't tell, the email is sent: once more is better than never. */
async function wasSent(
  log: EmailLog | undefined,
  id: string,
): Promise<boolean> {
  try {
    return (await log?.wasSent(id)) ?? false;
  } catch (error) {
    console.error(`The email log can't tell if ${id} was sent.`, error);

    return false;
  }
}

/** The email has left, so a failure here must not send it again. */
async function save(
  log: EmailLog | undefined,
  email: SentEmail,
): Promise<void> {
  try {
    await log?.save(email);
  } catch (error) {
    console.error(
      `The email "${email.name}" (${email.id}) was sent, but not saved in the log.`,
      error,
    );
  }
}

/** The job fails with the email's error, not with the log's. */
async function saveFailure(
  log: EmailLog | undefined,
  email: FailedEmail,
): Promise<void> {
  try {
    await log?.saveFailure(email);
  } catch (error) {
    console.error(
      `The log couldn't save why the email "${email.name}" (${email.id}) wasn't sent.`,
      error,
    );
  }
}

import type { JobRun } from '@tradk/framework';

import { logEmails } from './logEmails.js';
import type { EmailLog, LoggedEmail, SentEmail } from './log.js';
import type {
  Emails,
  Mailer,
  MailerOptions,
  ResendEmailInput,
} from './mailer.js';

import { isAllowed } from './onlyTo.js';

type Options = MailerOptions<Emails>;

/** Loads, renders and sends an email, unless the log has it. */
export async function deliver(
  options: Options,
  mailer: Mailer<any>,
  name: string,
  payload: unknown,
  { id }: JobRun,
): Promise<void> {
  if (await wasSent(options.log, id)) {
    return;
  }

  const data = await mailer.load(name, payload);

  if (!data) {
    return;
  }

  const { to, ...content } = await mailer.render(name, data);

  if (!to) {
    return;
  }

  // Before it's sent: if this fails, the email isn't sent twice
  const reference = options.emails[name]!.reference?.(payload);

  await send(options, id, { name, payload, reference, to, ...content });
}

/** Sends what the log has, which gets an entry for this one too. */
export async function deliverAgain(
  options: Options,
  { emailId, to }: ResendEmailInput,
  { id }: JobRun,
): Promise<void> {
  if (await wasSent(options.log, id)) {
    return;
  }

  const email = await options.log?.load(emailId);

  if (!email) {
    throw new Error(`The log doesn't have what the email "${emailId}" said.`);
  }

  await send(options, id, { ...email, to: to ?? email.to });
}

async function send(
  { from, transport, emails, onlyTo, log }: Options,
  id: string,
  { name, payload, reference, ...content }: LoggedEmail,
): Promise<void> {
  const message = { id, from, ...content };

  if (!isAllowed(onlyTo, message.to)) {
    console.log("Not sent, as the mailer's `onlyTo` doesn't have the address:");
    await logEmails().send(message);

    return;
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

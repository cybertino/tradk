import type { ActionContext, JobRun } from '@tradk/framework';

import { countParts } from './countParts.js';
import type { FailedSms, SentSms, SmsJob, SmsLog } from './log.js';
import { logSms } from './logSms.js';
import { NotSent, Skipped } from './notSent.js';
import type { SmsMessages, Texter, TexterOptions } from './texter.js';
import type { SmsMessage } from './transport.js';

type Options = TexterOptions<SmsMessages>;
type NumberOf = Texter['numberOf'];

/** How far a delivery came. It's what the log gets if it fails. */
type Progress = Pick<FailedSms, 'stage' | 'to' | 'text'>;

/** Loads and sends an SMS, unless the log has it. */
export async function deliver(
  options: Options,
  numberOf: NumberOf,
  context: ActionContext,
  job: SmsJob,
  { id, lastAttempt }: JobRun,
): Promise<void> {
  if (await wasSent(options.log, id)) {
    return;
  }

  const progress: Progress = {
    stage: 'preparing',
    to: undefined,
    text: undefined,
  };

  try {
    const message = await prepare(
      options,
      numberOf,
      context,
      { ...job, id },
      progress,
    );

    progress.stage = 'sending';
    await send(options, numberOf, job, message);
  } catch (error) {
    const final = error instanceof NotSent;

    await saveFailure(options.log, {
      ...job,
      ...progress,
      id,
      reference: referenceOf(options, job),
      transport: options.transport.name,
      error,
      willRetry: !lastAttempt && !final,
      skipped: error instanceof Skipped,
      keepText: options.messages[job.name]?.keepText,
    });

    if (!final) {
      throw error;
    }
  }
}

/** Runs the job of an SMS that failed. It keeps its entry in the log. */
export async function deliverFailed(
  options: Options,
  numberOf: NumberOf,
  context: ActionContext,
  smsId: string,
  run: JobRun,
): Promise<void> {
  const job = await options.log?.loadJob(smsId);

  if (!job) {
    // It's sent by now, or what it needs has expired
    console.warn(`The SMS "${smsId}" can't be tried again.`);

    return;
  }

  await deliver(options, numberOf, context, job, { ...run, id: smsId });
}

async function prepare(
  { from, messages }: Options,
  numberOf: NumberOf,
  context: ActionContext,
  { id, name, payload }: SmsJob & { id: string },
  progress: Progress,
): Promise<SmsMessage> {
  const sms = messages[name];

  if (!sms) {
    throw new Error(`The app has no SMS "${name}" anymore.`);
  }

  const data = await sms.load(context, payload);

  if (!data) {
    throw new Skipped('NOTHING_TO_SEND', 'There was nothing to send.');
  }

  const phone = sms.to(data);

  if (!phone) {
    throw new Skipped('NO_PHONE', 'There was no phone to send it to.');
  }

  progress.to = phone;

  const text = sms.text(data);

  progress.text = text;

  const to = numberOf(phone);

  if (!to) {
    progress.stage = 'number';
    console.warn(
      `The SMS "${name}" (${id}) isn't sent, as its number isn't a mobile one.`,
    );

    throw new NotSent('NOT_A_MOBILE_NUMBER', "It isn't a mobile number.");
  }

  progress.to = to;

  return { id, from, to, text };
}

async function send(
  { transport, messages, onlyTo, log }: Options,
  numberOf: NumberOf,
  job: SmsJob,
  message: SmsMessage,
): Promise<void> {
  const { name } = job;
  const { id, to, text } = message;

  if (onlyTo && !onlyTo.some((allowed) => numberOf(allowed) === to)) {
    console.log("Not sent, as the texter's `onlyTo` doesn't have the number:");
    await logSms().send(message);

    throw new Skipped(
      'NOT_IN_ONLY_TO',
      "The texter's `onlyTo` doesn't have the number.",
    );
  }

  // Before it's sent: if one of these fails, the SMS isn't sent twice
  const parts = countParts(text);
  const { keepText } = messages[name]!;
  const reference = referenceOf({ messages }, job);

  const receipt = await transport.send(message);

  if (receipt?.dryRun) {
    console.log(`The SMS "${name}" (${id}) was only checked, not sent.`);

    throw new Skipped('DRY_RUN', 'It was only checked, in a dry run.');
  }

  await save(log, {
    id,
    name,
    message,
    parts,
    providerId: receipt?.providerId,
    reference,
    keepText,
  });
}

/** An SMS is better sent without its reference than not at all. */
function referenceOf(
  { messages }: Pick<Options, 'messages'>,
  { name, payload }: SmsJob,
): string | undefined {
  try {
    return messages[name]?.reference?.(payload);
  } catch (error) {
    console.error(`The SMS "${name}" has no reference, as it failed.`, error);

    return undefined;
  }
}

/** If the log can't tell, the SMS is sent: once more is better than never. */
async function wasSent(log: SmsLog | undefined, id: string): Promise<boolean> {
  try {
    return (await log?.wasSent(id)) ?? false;
  } catch (error) {
    console.error(`The SMS log can't tell if ${id} was sent.`, error);

    return false;
  }
}

/** The SMS has left, so a failure here must not send it again. */
async function save(log: SmsLog | undefined, sms: SentSms): Promise<void> {
  try {
    await log?.save(sms);
  } catch (error) {
    console.error(
      `The SMS "${sms.name}" (${sms.id}) was sent, but not saved in the log.`,
      error,
    );
  }
}

/** The job fails with the SMS's error, not with the log's. */
async function saveFailure(
  log: SmsLog | undefined,
  sms: FailedSms,
): Promise<void> {
  try {
    await log?.saveFailure(sms);
  } catch (error) {
    console.error(
      `The log couldn't save why the SMS "${sms.name}" (${sms.id}) wasn't sent.`,
      error,
    );
  }
}

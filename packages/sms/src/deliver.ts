import type { ActionContext } from '@tradk/framework';

import { countParts } from './countParts.js';
import type { SentSms, SmsLog } from './log.js';
import { logSms } from './logSms.js';
import type { SmsMessages, Texter, TexterOptions } from './texter.js';

interface Delivery {
  context: ActionContext;
  name: string;
  payload: unknown;
  /** The job's. */
  id: string;
}

/** Loads and sends an SMS, unless the log has it. */
export async function deliver(
  { from, transport, messages, onlyTo, log }: TexterOptions<SmsMessages>,
  numberOf: Texter['numberOf'],
  { context, name, payload, id }: Delivery,
): Promise<void> {
  if (await wasSent(log, id)) {
    return;
  }

  const sms = messages[name]!;
  const data = await sms.load(context, payload);
  const phone = data && sms.to(data);

  if (!phone) {
    return;
  }

  const to = numberOf(phone);

  if (!to) {
    // Trying again wouldn't help
    console.warn(
      `The SMS "${name}" (${id}) isn't sent, as its number isn't a mobile one.`,
    );

    return;
  }

  // Before it's sent: if one of these fails, the SMS isn't sent twice
  const message = { id, from, to, text: sms.text(data) };
  const parts = countParts(message.text);
  const reference = sms.reference?.(payload);

  if (onlyTo && !onlyTo.some((allowed) => numberOf(allowed) === to)) {
    console.log("Not sent, as the texter's `onlyTo` doesn't have the number:");
    await logSms().send(message);

    return;
  }

  const receipt = await transport.send(message);

  if (receipt?.dryRun) {
    console.log(`The SMS "${name}" (${id}) was only checked, not sent.`);

    return;
  }

  await save(log, {
    id,
    name,
    message,
    parts,
    providerId: receipt?.providerId,
    reference,
    keepText: sms.keepText,
  });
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

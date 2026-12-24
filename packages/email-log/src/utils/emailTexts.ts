import { type FailedAttempt, formatDateTime } from '@tradk/admin-react';

import type { Failure, ListedEmail, MissingReason } from '../types.js';

export const MISSING_TEXTS: Record<
  MissingReason,
  { title: string; text: string }
> = {
  expired: {
    title: "This email isn't kept anymore",
    text: "What it said is deleted some time after it's sent. The log still has who got it and when, but it can't be sent again.",
  },
  not_kept: {
    title: "This email's content isn't kept",
    text: "Emails like this one may have secrets, so the log only has who got it and when. It can't be sent again.",
  },
};

/** Its name in the code, if it failed before it had a subject. */
export function titleOf({
  subject,
  name,
}: Pick<ListedEmail, 'subject' | 'name'>): string {
  return subject ?? name;
}

const STAGES = {
  preparing: "Couldn't be prepared",
  sending: "Couldn't be sent",
} satisfies Record<Failure['stage'], string>;

/** For `<DeliveryStatus>`. */
export function attemptOf(failure: Failure): FailedAttempt {
  const { stage, message, code } = failure;

  return {
    ...failure,
    reason: `${STAGES[stage]}: ${message ?? code ?? 'unknown error'}`,
  };
}

/** When it was sent, or last tried if it wasn't. */
export function sentOn(
  message: Pick<ListedEmail, 'sentAt' | 'status'>,
): string {
  const verb = message.status === 'sent' ? 'Sent' : 'Last tried';

  return `${verb} on ${formatDateTime(message.sentAt)}`;
}

import { type FailedAttempt, formatDateTime } from '@tradk/admin-react';

import type { Failure, ListedSms } from '../types.js';

export const MISSING_TEXTS = {
  expired: "The text isn't kept anymore",
  not_kept: "The text isn't kept, as it may have secrets",
} satisfies Record<NonNullable<ListedSms['missingReason']>, string>;

const STAGES = {
  preparing: "Couldn't be prepared",
  number: 'Wrong number',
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
export function sentOn(message: Pick<ListedSms, 'sentAt' | 'status'>): string {
  const verb = message.status === 'sent' ? 'Sent' : 'Last tried';

  return `${verb} on ${formatDateTime(message.sentAt)}`;
}

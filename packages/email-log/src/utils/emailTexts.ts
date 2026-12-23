import type { ListedEmail, MissingReason } from '../types.js';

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

export function sentAt({ sentAt }: Pick<ListedEmail, 'sentAt'>): string {
  return sentAt.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

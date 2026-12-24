import { eq, ilike, ne, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { failuresOf } from '../internal/failuresOf.js';
import { SentMessages } from '../tables/index.js';
import { containing } from '../utils/containing.js';

const PAGE_SIZE = 20;

export interface ListSentSmsQuery {
  /** Finds them by a part of the number or the text. */
  search?: string;
  /** Only those to this number, with its country's code: `texter.numberOf(phone)`. */
  recipient?: string;
  /** Only those about this, e.g. `order:42`. */
  reference?: string;
  /** Only those that were sent, or that weren't, also if they'll be tried again. */
  status?: 'sent' | 'unsent';
  /** From 1. */
  page?: number;
}

/**
 * The newest first. Each has its `text`, or `missingReason` if it isn't kept,
 * and the attempts that failed.
 */
export const listSentSms = defineAction(
  async (
    { db },
    { search, recipient, reference, status, page = 1 }: ListSentSmsQuery = {},
  ) => {
    const query = db
      .query(SentMessages)
      .orderBy((t) => t.sentAt, 'desc')
      .orderBy((t) => t.id)
      // One more than the page has, to know if there's a next one
      .limit(PAGE_SIZE + 1)
      .offset((page - 1) * PAGE_SIZE);

    if (search) {
      query.where((t) =>
        or(
          ilike(t.recipient, containing(search)),
          ilike(t.text, containing(search)),
        ),
      );
    }

    if (recipient !== undefined) {
      query.where((t) => eq(t.recipient, recipient));
    }

    if (reference !== undefined) {
      query.where((t) => eq(t.reference, reference));
    }

    if (status !== undefined) {
      query.where((t) =>
        status === 'sent' ? eq(t.status, 'sent') : ne(t.status, 'sent'),
      );
    }

    const rows = await query;
    const messages = rows.slice(0, PAGE_SIZE);
    const failures = await failuresOf(
      db,
      messages.map(({ id }) => id),
    );

    return {
      messages: messages.map((sms) => ({ ...sms, failures: failures(sms.id) })),
      hasMore: rows.length > PAGE_SIZE,
    };
  },
);

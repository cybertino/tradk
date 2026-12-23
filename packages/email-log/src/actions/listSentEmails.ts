import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentEmails } from '../tables/index.js';

const PAGE_SIZE = 20;

export interface ListSentEmailsQuery {
  /** Only those to this address. */
  recipient?: string;
  /** Only those about this, e.g. `order:42`. */
  reference?: string;
  /** From 1. */
  page?: number;
}

/** The newest first, without what they said. */
export const listSentEmails = defineAction(
  async (
    { db },
    { recipient, reference, page = 1 }: ListSentEmailsQuery = {},
  ) => {
    const query = db
      .query(SentEmails)
      .orderBy((t) => t.sentAt, 'desc')
      .orderBy((t) => t.id)
      // One more than the page has, to know if there's a next one
      .limit(PAGE_SIZE + 1)
      .offset((page - 1) * PAGE_SIZE);

    if (recipient !== undefined) {
      query.where((t) => eq(t.recipient, recipient));
    }

    if (reference !== undefined) {
      query.where((t) => eq(t.reference, reference));
    }

    const rows = await query;

    return {
      emails: rows.slice(0, PAGE_SIZE),
      hasMore: rows.length > PAGE_SIZE,
    };
  },
);

import { eq, ilike, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SentEmails } from '../tables/index.js';
import { containing } from '../utils/containing.js';

const PAGE_SIZE = 20;

export interface ListSentEmailsQuery {
  /** Finds them by a part of the address or the subject. */
  search?: string;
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
    { search, recipient, reference, page = 1 }: ListSentEmailsQuery = {},
  ) => {
    const query = db
      .query(SentEmails)
      .orderBy((t) => t.sentAt, 'desc')
      .orderBy((t) => t.id)
      // One more than the page has, to know if there's a next one
      .limit(PAGE_SIZE + 1)
      .offset((page - 1) * PAGE_SIZE);

    if (search) {
      query.where((t) =>
        or(
          ilike(t.recipient, containing(search)),
          ilike(t.subject, containing(search)),
        ),
      );
    }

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

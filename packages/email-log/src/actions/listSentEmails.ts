import { eq, ilike, ne, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { failuresOf } from '../internal/failuresOf.js';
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
  /** Only those that were sent, or that weren't, also if they'll be tried again. */
  status?: 'sent' | 'unsent';
  /** From 1. */
  page?: number;
}

/** The newest first, without what they said. Each has the attempts that failed. */
export const listSentEmails = defineAction(
  async (
    { db },
    {
      search,
      recipient,
      reference,
      status,
      page = 1,
    }: ListSentEmailsQuery = {},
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

    if (status !== undefined) {
      query.where((t) =>
        status === 'sent' ? eq(t.status, 'sent') : ne(t.status, 'sent'),
      );
    }

    const rows = await query;
    const emails = rows.slice(0, PAGE_SIZE);
    const failures = await failuresOf(
      db,
      emails.map(({ id }) => id),
    );

    return {
      emails: emails.map((email) => ({
        ...email,
        failures: failures(email.id),
      })),
      hasMore: rows.length > PAGE_SIZE,
    };
  },
);

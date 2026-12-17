import { ilike, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { Customers } from '../tables/index.js';

/** The newest first. Finds them by name or email. */
export const listCustomers = defineAction(
  async ({ db }, { search, page }: ListQuery = {}) => {
    const { limit, offset } = pageRange(page);

    const query = db
      .query(Customers)
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id)
      .limit(limit)
      .offset(offset);

    if (search) {
      query.where((t) =>
        or(
          ilike(t.name, containing(search)),
          ilike(t.email, containing(search)),
        ),
      );
    }

    const { rows, hasMore } = pageOf(await query);

    return { customers: rows, hasMore };
  },
);

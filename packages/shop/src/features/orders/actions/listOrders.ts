import {
  eq,
  ilike,
  inArray,
  or,
  type ColumnsOf,
  type DbContext,
  type SqlExpression,
  type TableOf,
} from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { Quotes } from '../../quotes/tables/index.js';
import { Orders, type OrderStatus } from '../tables/index.js';
import { withQuote } from '../utils/withQuote.js';

export interface ListOrdersQuery extends ListQuery {
  status?: OrderStatus;
}

/** The highest order number the database can have. */
const MAX_NUMBER = 2 ** 31 - 1;

/**
 * The newest first, with who ordered and for how much. Finds them by number
 * (`12` or `#12`), or by the customer's name, email or phone.
 */
export const listOrders = defineAction(
  async ({ db }, listQuery: ListOrdersQuery = {}) => {
    const { ids, hasMore } = await findOrderIds(db, listQuery);

    const rows = await db
      .query(Orders)
      .where((t) => inArray(t.id, ids))
      .orderBy((t) => t.number, 'desc')
      .with({ quote: true });

    return { orders: rows.map(withQuote), hasMore };
  },
);

/** Who ordered is in the quote, so it's joined to search in it. */
async function findOrderIds(
  db: DbContext,
  { search, status, page }: ListOrdersQuery,
): Promise<{ ids: string[]; hasMore: boolean }> {
  const { limit, offset } = pageRange(page);

  const query = db
    .query(Orders)
    .join(Quotes, (order, quote) => eq(order.quoteId, quote.id))
    .orderBy((order) => order.number, 'desc')
    .limit(limit)
    .offset(offset);

  if (status) {
    query.where((order) => eq(order.status, status));
  }

  if (search) {
    query.where((order, quote) => matches(search, order, quote));
  }

  const { rows, hasMore } = pageOf(
    await query.select((order) => ({ id: order.id })),
  );

  return { ids: rows.map(({ id }) => id), hasMore };
}

function matches(
  search: string,
  order: ColumnsOf<TableOf<typeof Orders>>,
  quote: ColumnsOf<TableOf<typeof Quotes>>,
): SqlExpression<boolean> {
  const number = numberIn(search);

  return or(
    number === undefined ? undefined : eq(order.number, number),
    ilike(quote.name, containing(search)),
    ilike(quote.email, containing(search)),
    ilike(quote.phone, containing(search)),
  );
}

/** Of `12` or `#12`. */
function numberIn(search: string): number | undefined {
  const digits = /^#?(\d+)$/.exec(search.trim())?.[1];
  const number = Number(digits);

  return digits && number <= MAX_NUMBER ? number : undefined;
}

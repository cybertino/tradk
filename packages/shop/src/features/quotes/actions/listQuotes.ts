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
import { Orders } from '../../orders/tables/index.js';
import {
  hasQuoteStatus,
  quoteStatusOf,
  type QuoteStatus,
} from '../internal/quoteStatus.js';
import { Quotes } from '../tables/index.js';

export interface ListQuotesQuery extends ListQuery {
  status?: QuoteStatus;
}

/**
 * The newest first, with what became of them. Finds them by the customer's
 * name, email or phone.
 */
export const listQuotes = defineAction(
  async ({ db }, listQuery: ListQuotesQuery = {}) => {
    const { found, hasMore } = await findQuotes(db, listQuery);
    const orders = new Map(found.map(({ id, orderId }) => [id, orderId]));

    const quotes = await db
      .query(Quotes)
      .where((t) => inArray(t.id, [...orders.keys()]))
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id);

    return {
      quotes: quotes.map((quote) => ({
        ...quote,
        status: quoteStatusOf(quote, Boolean(orders.get(quote.id))),
      })),
      hasMore,
    };
  },
);

async function findQuotes(
  db: DbContext,
  { search, status, page }: ListQuotesQuery,
) {
  const { limit, offset } = pageRange(page);

  const query = db
    .query(Quotes)
    .leftJoin(Orders, (quote, order) => eq(order.quoteId, quote.id))
    .orderBy((quote) => quote.createdAt, 'desc')
    .orderBy((quote) => quote.id)
    .limit(limit)
    .offset(offset);

  if (status) {
    query.where((quote, order) => hasQuoteStatus(status, quote, order));
  }

  if (search) {
    query.where((quote) => matches(search, quote));
  }

  const { rows, hasMore } = pageOf(
    await query.select((quote, order) => ({ id: quote.id, orderId: order.id })),
  );

  return { found: rows, hasMore };
}

function matches(
  search: string,
  quote: ColumnsOf<TableOf<typeof Quotes>>,
): SqlExpression<boolean> {
  return or(
    ilike(quote.name, containing(search)),
    ilike(quote.email, containing(search)),
    ilike(quote.phone, containing(search)),
  );
}

import type { Handlers } from '@tradk/api/server';
import { eq, ilike, inArray, or, type ColumnsOf, type SqlExpression, type TableOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { Orders as ShopOrders, Quotes as ShopQuotes } from '@tradk/shop';

import { containing, pageOf, pageRange } from '../shared/paging.js';
import { found, shopOf, type ShopTradk } from '../shared/shopTradk.js';
import type { ListOrdersQuery, OrderRoutes } from './orders.routes.js';

/** The highest order number the database can have. */
const MAX_NUMBER = 2 ** 31 - 1;

export function orderHandlers(tradk: ShopTradk): Handlers<OrderRoutes> {
  const { tables, actions } = shopOf(tradk);
  const { Orders, Quotes } = tables;

  /** Who ordered is in the quote, so it's joined to search in it. */
  const findOrderIds = defineAction(async ({ db }, { search, status, page }: ListOrdersQuery) => {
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

    const { rows, hasMore } = pageOf(await query.select((order) => ({ id: order.id })));

    return { ids: rows.map(({ id }) => id), hasMore };
  });

  const listOrders = defineAction(async ({ db }, listQuery: ListOrdersQuery) => {
    const { ids, hasMore } = await findOrderIds(listQuery);

    const rows = await db
      .query(Orders)
      .where((t) => inArray(t.id, ids))
      .orderBy((t) => t.number, 'desc')
      .with({ quote: true });

    return { orders: rows.map(withQuote), hasMore };
  });

  const getOrder = defineAction(async ({ db }, id: string) => {
    const row = await db
      .query(Orders)
      .where((t) => eq(t.id, id))
      .with({ quote: true, items: true })
      .first();

    return withQuote(found(row, 'orders', id));
  });

  return {
    listOrders: ({ query }) => listOrders(query),
    getOrder: ({ params: { id } }) => getOrder(id),

    cancelOrder: async ({ params: { id } }) => {
      await actions.cancelOrder(id);
    },

    completeOrder: async ({ params: { id } }) => {
      await actions.completeOrder(id);
    },
  };
}

function matches(
  search: string,
  order: ColumnsOf<TableOf<typeof ShopOrders>>,
  quote: ColumnsOf<TableOf<typeof ShopQuotes>>,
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

/** The quote has who ordered and for how much. What both have, like `id`, is the order's. */
function withQuote<O extends { quote: object }>({ quote, ...order }: O): Omit<O, 'quote'> & Omit<O['quote'], keyof O> {
  return { ...quote, ...order } as Omit<O, 'quote'> & Omit<O['quote'], keyof O>;
}

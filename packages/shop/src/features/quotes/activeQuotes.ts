import {
  and,
  eq,
  gt,
  inArray,
  isNull,
  ne,
  or,
  type AnyColumn,
  type ColumnsOf,
  type DbContext,
  type SqlExpression,
  type TableOf,
} from '@tradk/db';

import { Orders } from '../orders/tables/index.js';
import { LineItems, Quotes } from './tables/index.js';

type OrderColumns = { id: AnyColumn };

/**
 * Not cancelled, expired or ordered: its items are kept in stock. Nothing has
 * to run when it expires. Once it's ordered, the variants' `reserved` has them.
 */
function isActive(quote: ColumnsOf<TableOf<typeof Quotes>>, order: OrderColumns): SqlExpression<boolean> {
  return and(isNull(quote.cancelledAt), gt(quote.expiresAt, new Date()), isNull(order.id));
}

/** The quote, if it's active. */
export async function activeQuote(db: DbContext, id: string): Promise<{ id: string } | undefined> {
  return db
    .query(Quotes)
    .leftJoin(Orders, (quote, order) => eq(order.quoteId, quote.id))
    .where((quote, order) => and(eq(quote.id, id), isActive(quote, order)))
    .select((quote) => ({ id: quote.id }))
    .first();
}

/** The quote a cart is being paid with, if any. */
export async function activeQuoteOf(db: DbContext, cartId: string): Promise<{ id: string } | undefined> {
  return db
    .query(Quotes)
    .leftJoin(Orders, (quote, order) => eq(order.quoteId, quote.id))
    .where((quote, order) => and(eq(quote.cartId, cartId), isActive(quote, order)))
    .select((quote) => ({ id: quote.id }))
    .first();
}

/** How many of each variant are kept for active quotes, other than those of the cart itself. */
export async function quantitiesKeptForOthers(
  db: DbContext,
  cartId: string,
  variantIds: string[],
): Promise<Map<string, number>> {
  const items = await db
    .query(LineItems)
    .join(Quotes, (item, quote) => eq(item.quoteId, quote.id))
    .leftJoin(Orders, (item, quote, order) => eq(order.quoteId, quote.id))
    .where((item, quote, order) =>
      and(
        inArray(item.variantId, variantIds),
        isActive(quote, order),
        or(isNull(quote.cartId), ne(quote.cartId, cartId)),
      ),
    )
    .select((item) => ({ variantId: item.variantId, quantity: item.quantity }));

  const kept = new Map<string, number>();

  for (const { variantId, quantity } of items) {
    kept.set(variantId!, (kept.get(variantId!) ?? 0) + quantity);
  }

  return kept;
}

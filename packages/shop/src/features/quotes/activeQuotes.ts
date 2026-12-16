import {
  and,
  eq,
  gt,
  inArray,
  isNull,
  ne,
  or,
  type ColumnsOf,
  type DbContext,
  type RowOf,
  type SqlExpression,
  type TableOf,
} from '@tradk/db';

import { LineItems, Quotes } from './tables/index.js';

/** Not cancelled, and not expired: its items are kept in stock. Nothing has to run when it expires. */
function isActive(quote: ColumnsOf<TableOf<typeof Quotes>>): SqlExpression<boolean> {
  return and(isNull(quote.cancelledAt), gt(quote.expiresAt, new Date()));
}

/** The quote a cart is being paid with, if any. */
export async function activeQuoteOf(db: DbContext, cartId: string): Promise<RowOf<typeof Quotes> | undefined> {
  return db
    .query(Quotes)
    .where((t) => and(eq(t.cartId, cartId), isActive(t)))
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
    .where((item, quote) =>
      and(
        inArray(item.variantId, variantIds),
        isActive(quote),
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

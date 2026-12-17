import { columnsOf, eq, sql, type DbContext, type RowOf } from '@tradk/db';

import { checkOutCart } from '../carts/checkOutCart.js';
import { ProductVariants } from '../products/tables/index.js';
import { LineItems, type Quotes } from '../quotes/tables/index.js';
import { Orders } from './tables/index.js';

type LineItem = RowOf<typeof LineItems>;

/**
 * Makes a quote an order, whether it's still active or not: the money may
 * arrive late. Lock the quote with `touchQuote()` and check that it has no
 * order before.
 */
export async function orderFromQuote(
  db: DbContext,
  quote: RowOf<typeof Quotes>,
): Promise<{ id: string; number: number }> {
  const items = await db
    .query(LineItems)
    .where((t) => eq(t.quoteId, quote.id));

  if (quote.cartId !== null) {
    await checkOutCart(db, quote.cartId, items);
  }

  await reserve(db, items);

  const [order] = await db
    .insert(Orders)
    .values({ quoteId: quote.id })
    .returning((t) => ({ id: t.id, number: t.number }));

  return order!;
}

/** Keeps the items in stock until they're shipped. The quote did so until now. */
async function reserve(db: DbContext, items: LineItem[]): Promise<void> {
  const quantities = new Map<string, number>();

  for (const { variantId, quantity } of items) {
    if (variantId !== null) {
      quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
    }
  }

  // Always in the same order, or two orders could wait for each other forever
  for (const id of [...quantities.keys()].sort()) {
    await db
      .update(ProductVariants)
      .set({ reserved: sql<number>`${columnsOf(ProductVariants).reserved} + ${quantities.get(id)}` })
      .where((t) => eq(t.id, id));
  }
}

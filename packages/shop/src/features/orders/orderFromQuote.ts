import { eq, type DbContext, type RowOf } from '@tradk/db';

import { checkOutCart } from '../carts/checkOutCart.js';
import { LineItems, type Quotes } from '../quotes/tables/index.js';
import { reserveItems } from './stock.js';
import { Orders } from './tables/index.js';

/**
 * Makes a quote an order, whether it's still active or not: the money may
 * arrive late. Lock the quote with `touchQuote()` and check that it has no
 * order before.
 */
export async function orderFromQuote(
  db: DbContext,
  quote: RowOf<typeof Quotes>,
): Promise<{ id: string; number: number }> {
  if (quote.cartId !== null) {
    const items = await db
      .query(LineItems)
      .where((t) => eq(t.quoteId, quote.id));

    await checkOutCart(db, quote.cartId, items);
  }

  await reserveItems(db, quote.id);

  const [order] = await db
    .insert(Orders)
    .values({ quoteId: quote.id })
    .returning((t) => ({ id: t.id, number: t.number }));

  return order!;
}

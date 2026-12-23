import { eq, type RowOf } from '@tradk/db';
import { defineAction, emit } from '@tradk/framework';

import { checkOutCart } from '../../carts/internal/checkOutCart.js';
import { LineItems, type Quotes } from '../../quotes/tables/index.js';
import { orderPlaced } from '../events.js';
import { Orders } from '../tables/index.js';
import { reserveItems } from './stock.js';

/**
 * Makes a quote an order, whether it's still active or not: the money may
 * arrive late. Lock the quote with `lockQuote()` and check that it has no
 * order before.
 */
export const orderFromQuote = defineAction(
  async ({ db }, quote: RowOf<typeof Quotes>) => {
    if (quote.cartId !== null) {
      const items = await db
        .query(LineItems)
        .where((t) => eq(t.quoteId, quote.id));

      await checkOutCart({ id: quote.cartId, ordered: items });
    }

    await reserveItems(quote.id);

    const [order] = await db
      .insert(Orders)
      .values({ quoteId: quote.id })
      .returning((t) => ({ id: t.id, number: t.number }));

    await emit(orderPlaced, { orderId: order!.id });

    return order!;
  },
);

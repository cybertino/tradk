import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Carts } from '../../carts/tables/index.js';
import { Quotes } from '../tables/index.js';

/**
 * A quote, locked until the action ends, so it can't be ordered and cancelled at
 * the same time. Its cart is locked before it, as everywhere: in another order,
 * two actions could wait for each other forever.
 */
export const lockQuote = defineAction(async ({ db }, id: string) => {
  const row = await db
    .query(Quotes)
    .where((t) => eq(t.id, id))
    .first();

  const { cartId } = found(row, Quotes, id);

  if (cartId !== null) {
    await db
      .query(Carts)
      .where((t) => eq(t.id, cartId))
      .forUpdate();
  }

  // Again, as it may have changed while waiting for the cart
  const quote = await db
    .query(Quotes)
    .where((t) => eq(t.id, id))
    .forUpdate()
    .first();

  return found(quote, Quotes, id);
});

import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { Carts } from '../carts/tables/index.js';
import { Quotes } from './tables/index.js';

type Quote = RowOf<typeof Quotes>;

/**
 * A quote, locked until the action ends, so it can't be ordered and cancelled at
 * the same time. Its cart is locked before it, as everywhere: in another order,
 * two actions could wait for each other forever.
 */
export async function lockQuote(db: DbContext, id: string): Promise<Quote> {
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
}

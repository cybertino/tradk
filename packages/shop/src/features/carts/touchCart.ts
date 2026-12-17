import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { shopError } from '../../shared/shopError.js';
import { activeQuoteOf } from '../quotes/activeQuotes.js';
import { Carts } from './tables/index.js';

/**
 * Marks a cart as used. Call it before changing the items: it also locks the
 * cart until the action ends, so changes at the same time wait for each other.
 * Fails if it's ordered already.
 */
export async function touchCart(db: DbContext, id: string): Promise<RowOf<typeof Carts>> {
  const [cart] = await db
    .update(Carts)
    .set({ updatedAt: new Date() })
    .where((t) => eq(t.id, id))
    .returning();

  const touched = found(cart, 'Cart', id);

  if (touched.checkedOutAt !== null) {
    throw shopError('CART_ORDERED', `Cart "${id}" is ordered already.`, { cartId: id });
  }

  return touched;
}

/** `touchCart()` for changing what's in it, which can't be done while it's being paid. */
export async function touchUnquotedCart(db: DbContext, id: string): Promise<RowOf<typeof Carts>> {
  const cart = await touchCart(db, id);
  const quote = await activeQuoteOf(db, id);

  if (quote) {
    throw shopError(
      'CART_BEING_PAID',
      `Cart "${id}" is being paid: quote "${quote.id}" has to be cancelled or expire first.`,
      { cartId: id, quoteId: quote.id },
    );
  }

  return cart;
}

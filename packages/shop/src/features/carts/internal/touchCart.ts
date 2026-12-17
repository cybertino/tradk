import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { activeQuoteOf } from '../../quotes/internal/activeQuotes.js';
import { Carts } from '../tables/index.js';

/**
 * Marks a cart as used. Call it before changing the items: it also locks the
 * cart until the action ends, so changes at the same time wait for each other.
 * Fails if it's ordered already.
 */
export const touchCart = defineAction(async ({ db }, id: string) => {
  const [cart] = await db
    .update(Carts)
    .set({ updatedAt: new Date() })
    .where((t) => eq(t.id, id))
    .returning();

  const touched = found(cart, Carts, id);

  if (touched.checkedOutAt !== null) {
    throw shopError('CART_ORDERED', `Cart "${id}" is ordered already.`, {
      cartId: id,
    });
  }

  return touched;
});

/** `touchCart()` for changing what's in it, which can't be done while it's being paid. */
export const touchUnquotedCart = defineAction(async (_context, id: string) => {
  const cart = await touchCart(id);
  const quote = await activeQuoteOf(id);

  if (quote) {
    throw shopError(
      'CART_BEING_PAID',
      `Cart "${id}" is being paid: quote "${quote.id}" has to be cancelled or expire first.`,
      { cartId: id, quoteId: quote.id },
    );
  }

  return cart;
});

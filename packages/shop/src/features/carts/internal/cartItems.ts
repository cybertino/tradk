import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { CartItems } from '../tables/index.js';
import { touchUnquotedCart } from './touchCart.js';

/** An item, after locking its cart with `touchUnquotedCart()`. */
export const itemToChange = defineAction(async ({ db }, id: string) => {
  const item = await db
    .query(CartItems)
    .where((t) => eq(t.id, id))
    .first();

  const { cartId } = found(item, CartItems, id);

  await touchUnquotedCart(cartId);

  // Again, as it may have changed while waiting for the cart
  const locked = await db
    .query(CartItems)
    .where((t) => eq(t.id, id))
    .first();

  return found(locked, CartItems, id);
});

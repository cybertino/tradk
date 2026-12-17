import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { shopError } from '../../shared/shopError.js';
import { sortOrderAfter } from '../../shared/sortOrder.js';
import { CartItems } from './tables/index.js';
import { touchUnquotedCart } from './touchCart.js';

type CartItem = RowOf<typeof CartItems>;

/** An item, after locking its cart with `touchUnquotedCart()`. */
export async function itemToChange(db: DbContext, id: string): Promise<CartItem> {
  const item = await db
    .query(CartItems)
    .where((t) => eq(t.id, id))
    .first();

  const { cartId } = found(item, CartItems, id);

  await touchUnquotedCart(db, cartId);

  // Again, as it may have changed while waiting for the cart
  const locked = await db
    .query(CartItems)
    .where((t) => eq(t.id, id))
    .first();

  return found(locked, CartItems, id);
}

export async function nextSortOrder(db: DbContext, cartId: string): Promise<number> {
  const last = await db
    .query(CartItems)
    .where((t) => eq(t.cartId, cartId))
    .orderBy((t) => t.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

/** Far from what the database and JavaScript can count, also once it's multiplied by a price. */
export const MAX_QUANTITY = 1_000_000;

export function checkQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error(`The quantity has to be a whole number from 1, not ${quantity}.`);
  }

  if (quantity > MAX_QUANTITY) {
    throw shopError('QUANTITY_TOO_HIGH', `An item can't have more than ${MAX_QUANTITY}.`, { max: MAX_QUANTITY });
  }
}

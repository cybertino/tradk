import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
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

  const { cartId } = found(item, 'Cart item', id);

  await touchUnquotedCart(db, cartId);

  // Again, as it may have changed while waiting for the cart
  const locked = await db
    .query(CartItems)
    .where((t) => eq(t.id, id))
    .first();

  return found(locked, 'Cart item', id);
}

export async function nextSortOrder(db: DbContext, cartId: string): Promise<number> {
  const last = await db
    .query(CartItems)
    .where((t) => eq(t.cartId, cartId))
    .orderBy((t) => t.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

export function checkQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error(`The quantity has to be a whole number from 1, not ${quantity}.`);
  }
}

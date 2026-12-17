import { and, eq, isNull, ne, type DbContext, type RowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/shopError.js';
import { SORT_ORDER_STEP } from '../../../shared/sortOrder.js';
import { nextSortOrder } from '../cartItems.js';
import { CartItems, Carts } from '../tables/index.js';
import { touchCart, touchUnquotedCart } from '../touchCart.js';

type CartItem = RowOf<typeof CartItems>;

/**
 * Gives a guest's cart to a customer who signed in. If the customer already has
 * one, the guest's items are added to it and the guest's cart is deleted, so
 * use the returned id from then on.
 *
 * Doesn't fail if there aren't enough in stock: `getCart()` tells which.
 * Fails if the carts have to be joined while one of them is being paid.
 */
export const claimCart = defineAction(
  async ({ db }, { cartId, customerId }: { cartId: string; customerId: string }) => {
    const cart = await touchCart(db, cartId);

    if (cart.customerId === customerId) {
      return { id: cartId };
    }

    if (cart.customerId !== null) {
      throw shopError('CART_OF_ANOTHER_CUSTOMER', `Cart "${cartId}" belongs to another customer.`, { cartId });
    }

    const existing = await db
      .query(Carts)
      .where((t) => and(eq(t.customerId, customerId), ne(t.id, cartId), isNull(t.checkedOutAt)))
      .orderBy((t) => t.updatedAt, 'desc')
      .first();

    if (!existing) {
      await db
        .update(Carts)
        .set({ customerId })
        .where((t) => eq(t.id, cartId));

      return { id: cartId };
    }

    await touchUnquotedCart(db, cartId);
    await touchUnquotedCart(db, existing.id);
    await moveItems(db, cartId, existing.id);
    await db.delete(Carts).where((t) => eq(t.id, cartId));

    return { id: existing.id };
  },
);

/** Items of a variant the other cart has too are added up, and the rest go after its last one. */
async function moveItems(db: DbContext, fromId: string, toId: string): Promise<void> {
  const items = await itemsOf(db, fromId);
  const existing = (await itemsOf(db, toId)).filter((item) => !item.separate);

  let sortOrder = await nextSortOrder(db, toId);

  for (const item of items) {
    const same = item.separate ? undefined : existing.find((other) => other.variantId === item.variantId);

    if (same) {
      await db
        .update(CartItems)
        .set({ quantity: same.quantity + item.quantity })
        .where((t) => eq(t.id, same.id));

      continue;
    }

    // Moved rather than copied, so it keeps the plugins' columns
    await db
      .update(CartItems)
      .set({ cartId: toId, sortOrder })
      .where((t) => eq(t.id, item.id));

    sortOrder += SORT_ORDER_STEP;
  }
}

async function itemsOf(db: DbContext, cartId: string): Promise<CartItem[]> {
  return db
    .query(CartItems)
    .where((t) => eq(t.cartId, cartId))
    .orderBy((t) => t.sortOrder);
}

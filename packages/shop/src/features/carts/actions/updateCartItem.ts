import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { checkQuantity, itemToChange } from '../cartItems.js';
import { checkVariantInCart } from '../cartProblems.js';
import { CartItems } from '../tables/index.js';

export interface CartItemChanges {
  id: string;
  quantity: number;
}

/** Sets an item's quantity. It can always be lowered, also if there still aren't enough in stock. */
export const updateCartItem = defineAction(async ({ db }, { id, quantity }: CartItemChanges) => {
  checkQuantity(quantity);

  const before = await itemToChange(db, id);

  await db
    .update(CartItems)
    .set({ quantity })
    .where((t) => eq(t.id, id));

  if (quantity > before.quantity) {
    await checkVariantInCart(db, before.cartId, before.variantId);
  }

  return { id };
});

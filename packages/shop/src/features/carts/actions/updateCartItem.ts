import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { itemToChange } from '../internal/cartItems.js';
import { checkVariantInCart } from '../internal/checkVariantInCart.js';
import { CartItems } from '../tables/index.js';
import { checkQuantity } from '../utils/quantity.js';

export interface CartItemChanges {
  id: string;
  quantity: number;
}

/** Sets an item's quantity. It can always be lowered, also if there still aren't enough in stock. */
export const updateCartItem = defineAction(
  async ({ db }, { id, quantity }: CartItemChanges) => {
    checkQuantity(quantity);

    const before = await itemToChange(id);

    await db
      .update(CartItems)
      .set({ quantity })
      .where((t) => eq(t.id, id));

    if (quantity > before.quantity) {
      await checkVariantInCart({
        cartId: before.cartId,
        variantId: before.variantId,
      });
    }

    return { id };
  },
);

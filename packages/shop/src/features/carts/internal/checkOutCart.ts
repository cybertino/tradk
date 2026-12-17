import { and, eq, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { CartItems, Carts } from '../tables/index.js';

interface OrderedItem {
  cartItemId: string | null;
  quantity: number;
}

/**
 * Marks a cart as ordered, unless it has something that wasn't ordered. It may have
 * changed when a payment arrives after its quote ended: then the customer keeps
 * it.
 */
export const checkOutCart = defineAction(
  async ({ db }, { id, ordered }: { id: string; ordered: OrderedItem[] }) => {
    // Locks it, so it can't change in between
    const [cart] = await db
      .update(Carts)
      .set({ updatedAt: new Date() })
      .where((t) => and(eq(t.id, id), isNull(t.checkedOutAt)))
      .returning();

    if (!cart) {
      return;
    }

    const items = await db.query(CartItems).where((t) => eq(t.cartId, id));

    const allOrdered = items.every((item) =>
      ordered.some(
        ({ cartItemId, quantity }) =>
          cartItemId === item.id && quantity === item.quantity,
      ),
    );

    if (!allOrdered) {
      return;
    }

    await db
      .update(Carts)
      .set({ checkedOutAt: new Date() })
      .where((t) => eq(t.id, id));
  },
);

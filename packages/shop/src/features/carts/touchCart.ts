import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { Carts } from './tables/index.js';

/**
 * Marks a cart as used. Call it before changing the items: it also locks the
 * cart until the action ends, so changes at the same time wait for each other.
 */
export async function touchCart(db: DbContext, id: string): Promise<RowOf<typeof Carts>> {
  const [cart] = await db
    .update(Carts)
    .set({ updatedAt: new Date() })
    .where((t) => eq(t.id, id))
    .returning();

  return found(cart, 'Cart', id);
}

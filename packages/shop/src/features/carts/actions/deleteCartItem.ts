import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { itemToChange } from '../cartItems.js';
import { CartItems } from '../tables/index.js';

export const deleteCartItem = defineAction(async ({ db }, id: string) => {
  await itemToChange(db, id);
  await db.delete(CartItems).where((t) => eq(t.id, id));

  return { id };
});

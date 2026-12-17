import { defineAction } from '@tradk/framework';

import { Carts } from '../tables/index.js';

export interface NewCart {
  /** Left out for a guest's cart. */
  customerId?: string | null;
}

export const createCart = defineAction(
  async ({ db }, { customerId = null }: NewCart) => {
    const [cart] = await db
      .insert(Carts)
      .values({ customerId })
      .returning((t) => ({ id: t.id }));

    return cart!;
  },
);

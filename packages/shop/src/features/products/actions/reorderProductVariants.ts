import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { ProductVariants } from '../tables/index.js';

/** Puts a product's variants in the order of `ids`, which has all of them. */
export const reorderProductVariants = defineAction(
  async ({ db }, params: { productId: string; ids: string[] }) => {
    const current = await db
      .query(ProductVariants)
      .where((t) => eq(t.productId, params.productId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      params.ids,
    )) {
      await db
        .update(ProductVariants)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

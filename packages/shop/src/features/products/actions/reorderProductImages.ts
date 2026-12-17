import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { ProductImages } from '../tables/index.js';

/** Puts a product's images in the order of `ids`, which has all of them. */
export const reorderProductImages = defineAction(
  async ({ db }, params: { productId: string; ids: string[] }) => {
    const current = await db
      .query(ProductImages)
      .where((t) => eq(t.productId, params.productId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      params.ids,
    )) {
      await db
        .update(ProductImages)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

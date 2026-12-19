import { eq, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { ProductOptions } from '../tables/index.js';

/** Puts the shared options in the order of `ids`, which has all of them. */
export const reorderProductOptions = defineAction(
  async ({ db }, ids: string[]) => {
    const current = await db
      .query(ProductOptions)
      .where((t) => isNull(t.productId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      ids,
    )) {
      await db
        .update(ProductOptions)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

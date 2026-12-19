import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { ProductOptionValues } from '../tables/index.js';

/** Puts an option's values in the order of `ids`, which has all of them. */
export const reorderProductOptionValues = defineAction(
  async ({ db }, params: { optionId: string; ids: string[] }) => {
    const current = await db
      .query(ProductOptionValues)
      .where((t) => eq(t.optionId, params.optionId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      params.ids,
    )) {
      await db
        .update(ProductOptionValues)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

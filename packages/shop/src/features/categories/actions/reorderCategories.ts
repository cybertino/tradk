import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { Categories } from '../tables/index.js';
import { childrenOf } from '../utils/childrenOf.js';

export interface CategoryOrder {
  /** `null` for the root categories. */
  parentId: string | null;
  ids: string[];
}

/** Puts a category's children in the order of `ids`, which has all of them. */
export const reorderCategories = defineAction(
  async ({ db }, { parentId, ids }: CategoryOrder) => {
    const current = await db
      .query(Categories)
      .where(childrenOf(parentId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      ids,
    )) {
      await db
        .update(Categories)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

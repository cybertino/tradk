import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { ProductCategories } from '../tables/index.js';

export interface CategoryProductOrder {
  categoryId: string;
  productIds: string[];
}

/**
 * Puts a category's products in the order of `productIds`, which has all of
 * them. To move one, `addProductToCategory()` with a `sortOrder` is enough.
 */
export const reorderCategoryProducts = defineAction(
  async ({ db }, params: CategoryProductOrder) => {
    const { categoryId, productIds } = params;
    const current = await db
      .query(ProductCategories)
      .where((t) => eq(t.categoryId, categoryId))
      .orderBy((t) => t.productId)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.productId),
      productIds,
    )) {
      await db
        .update(ProductCategories)
        .set({ sortOrder })
        .where((t) => and(eq(t.categoryId, categoryId), eq(t.productId, id)));
    }
  },
);

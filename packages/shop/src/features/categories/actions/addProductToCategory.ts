import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { ProductCategories } from '../tables/index.js';

export interface CategoryProduct {
  categoryId: string;
  productId: string;
  /** The product's place in the category: last if left out. */
  sortOrder?: number;
}

/** Adds a product to a category. If it's already there, only a given `sortOrder` changes. */
export const addProductToCategory = defineAction(
  async ({ db }, params: CategoryProduct) => {
    const { categoryId, productId, sortOrder } = params;

    if (sortOrder !== undefined) {
      await db
        .upsert(ProductCategories)
        .values({ categoryId, productId, sortOrder });

      return;
    }

    await db
      .insert(ProductCategories)
      .values({
        categoryId,
        productId,
        sortOrder: await nextSortOrder({
          table: ProductCategories,
          where: eq(columnsOf(ProductCategories).categoryId, categoryId),
        }),
      })
      .onConflictDoNothing();
  },
);

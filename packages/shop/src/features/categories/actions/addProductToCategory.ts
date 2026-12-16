import { eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { ProductCategories } from '../tables/index.js';

export interface CategoryProduct {
  categoryId: string;
  productId: string;
  /** The product's place in the category: last if left out. */
  sortOrder?: number;
}

/** Adds a product to a category. If it's already there, only a given `sortOrder` changes. */
export const addProductToCategory = defineAction(async ({ db }, params: CategoryProduct) => {
  const { categoryId, productId, sortOrder } = params;

  if (sortOrder !== undefined) {
    await db.upsert(ProductCategories).values({ categoryId, productId, sortOrder });

    return;
  }

  await db
    .insert(ProductCategories)
    .values({ categoryId, productId, sortOrder: await nextSortOrder(db, categoryId) })
    .onConflictDoNothing();
});

async function nextSortOrder(db: DbContext, categoryId: string): Promise<number> {
  const last = await db
    .query(ProductCategories)
    .where((t) => eq(t.categoryId, categoryId))
    .orderBy((t) => t.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

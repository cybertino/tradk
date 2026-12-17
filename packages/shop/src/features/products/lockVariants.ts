import { inArray, type DbContext } from '@tradk/db';

import { ProductVariants } from './tables/index.js';

/**
 * Makes quotes and orders with the same variants wait for each other, so they
 * can't both get the last one. Check the stock after it, not before.
 */
export async function lockVariants(db: DbContext, ids: string[]): Promise<void> {
  // Always in the same order, or two of them could wait for each other forever
  await db
    .query(ProductVariants)
    .where((t) => inArray(t.id, ids))
    .orderBy((t) => t.id)
    .forUpdate();
}

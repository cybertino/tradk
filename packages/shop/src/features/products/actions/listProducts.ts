import { ilike, inArray, or, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { Products, ProductVariants } from '../tables/index.js';

/** How many products a search finds by the SKUs of their variants, at most. */
const MAX_SKU_MATCHES = 200;

/**
 * All products, also those that aren't shown, the newest first, with their
 * variants. Finds them by name, slug or a variant's SKU.
 */
export const listProducts = defineAction(
  async ({ db }, { search, page }: ListQuery = {}) => {
    const { limit, offset } = pageRange(page);

    const query = db
      .query(Products)
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id)
      .limit(limit)
      .offset(offset);

    if (search) {
      const ids = await productIdsBySku(db, search);

      query.where((t) =>
        or(
          ilike(t.name, containing(search)),
          ilike(t.slug, containing(search)),
          inArray(t.id, ids),
        ),
      );
    }

    const { rows, hasMore } = pageOf(
      await query.with({ variants: { with: { optionValues: true } } }),
    );

    return { products: rows, hasMore };
  },
);

async function productIdsBySku(
  db: DbContext,
  search: string,
): Promise<string[]> {
  const variants = await db
    .query(ProductVariants)
    .where((t) => ilike(t.sku, containing(search)))
    .limit(MAX_SKU_MATCHES);

  return variants.map(({ productId }) => productId);
}

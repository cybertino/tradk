import { and, eq, ilike, inArray, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { Products, ProductVariants } from '../tables/index.js';
import { shownVariants } from '../utils/shownVariants.js';

/**
 * The products that the shop sells, by name, with their images, the variants
 * that are shown and whether they can be bought. Finds them by name.
 *
 * A product whose variants are all `unavailable` isn't listed, but
 * `getCatalogProduct()` still has it, so links to it work. One that's only sold
 * out is listed.
 */
export const listCatalogProducts = defineAction(
  async ({ db }, listQuery: ListQuery = {}) => {
    const { ids, hasMore } = await findProductIds(db, listQuery);

    const rows = await db
      .query(Products)
      .where((t) => inArray(t.id, ids))
      .orderBy((t) => t.name)
      .orderBy((t) => t.id)
      .with({ images: true, variants: { with: { optionValues: true } } });

    return {
      products: rows.map((product) => ({
        ...product,
        variants: shownVariants(product.variants),
      })),
      hasMore,
    };
  },
);

/** Those with a variant that's for sale, each once. */
async function findProductIds(
  db: DbContext,
  { search, page }: ListQuery,
): Promise<{ ids: string[]; hasMore: boolean }> {
  const { limit, offset } = pageRange(page);

  const query = db
    .query(Products)
    .join(ProductVariants, (product, variant) =>
      and(
        eq(variant.productId, product.id),
        eq(variant.active, true),
        eq(variant.unavailable, false),
      ),
    )
    .where((product) => eq(product.active, true))
    .groupBy((product) => product.id)
    .orderBy((product) => product.name)
    .orderBy((product) => product.id)
    .limit(limit)
    .offset(offset);

  if (search) {
    query.where((product) => ilike(product.name, containing(search)));
  }

  const { rows, hasMore } = pageOf(
    await query.select((product) => ({ id: product.id })),
  );

  return { ids: rows.map(({ id }) => id), hasMore };
}

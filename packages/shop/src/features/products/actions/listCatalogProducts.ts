import { inArray, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import {
  catalogProductIds,
  type CatalogFilter,
} from '../internal/catalogProductIds.js';
import { Products } from '../tables/index.js';
import { shownVariants } from '../utils/shownVariants.js';

/** A page of the catalog. */
export interface CatalogQuery extends ListQuery, CatalogFilter {}

/**
 * The products that the shop sells, by name, with their images, the variants
 * that are shown and whether they can be bought. Finds them by name, and by facets.
 *
 * A product whose variants are all `unavailable` isn't listed, but
 * `getCatalogProduct()` still has it, so links to it work. One that's only sold
 * out is listed.
 */
export const listCatalogProducts = defineAction(
  async ({ db }, listQuery: CatalogQuery = {}) => {
    const { ids, hasMore } = await findProductIds(db, listQuery);

    const rows = await db
      .query(Products)
      .where((t) => inArray(t.id, ids))
      .orderBy((t) => t.name)
      .orderBy((t) => t.id)
      .with({
        images: { with: { asset: true } },
        variants: { with: { optionValues: true } },
      });

    return {
      products: rows.map((product) => ({
        ...product,
        variants: shownVariants(product.variants),
      })),
      hasMore,
    };
  },
);

async function findProductIds(
  db: DbContext,
  { page, ...filter }: CatalogQuery,
): Promise<{ ids: string[]; hasMore: boolean }> {
  const { limit, offset } = pageRange(page);

  const { rows, hasMore } = pageOf(
    await catalogProductIds(db, filter)
      .orderBy((product) => product.name)
      .orderBy((product) => product.id)
      .limit(limit)
      .offset(offset),
  );

  return { ids: rows.map(({ id }) => id), hasMore };
}

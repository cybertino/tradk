import {
  and,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  or,
  type DbContext,
} from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { productIdsWith } from '../internal/productIdsWith.js';
import { Products, ProductVariants } from '../tables/index.js';

/** How many products a search finds by the SKUs of their variants, at most. */
const MAX_SKU_MATCHES = 200;

export interface ProductListQuery extends ListQuery {
  /** Only those that are shown in the shop, or only those that aren't. */
  active?: boolean;
  /** Only those without a variant that can be bought. */
  soldOut?: boolean;
  /** Only those with one of the values of each facet, by their codes: `{ material: ['cotton', 'wool'] }`. */
  facetValues?: Record<string, string[]>;
}

/**
 * All products, also those that aren't shown, the newest first, with their
 * variants. Finds them by name, slug or a variant's SKU.
 */
export const listProducts = defineAction(
  async ({ db }, listQuery: ProductListQuery = {}) => {
    const { ids, hasMore } = await findProductIds(db, listQuery);

    const products = await db
      .query(Products)
      .where((t) => inArray(t.id, ids))
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id)
      .with({ variants: { with: { optionValues: true } } });

    return { products, hasMore };
  },
);

async function findProductIds(
  db: DbContext,
  { search, active, soldOut, facetValues = {}, page }: ProductListQuery,
): Promise<{ ids: string[]; hasMore: boolean }> {
  const { limit, offset } = pageRange(page);

  const query = db
    .query(Products)
    // Those that are available, as `shownVariants()` says it
    .leftJoin(ProductVariants, (product, variant) =>
      and(
        eq(variant.productId, product.id),
        eq(variant.active, true),
        eq(variant.unavailable, false),
        or(isNull(variant.stock), gt(variant.stock, variant.reserved)),
      ),
    )
    .groupBy((product) => product.id)
    .orderBy((product) => product.createdAt, 'desc')
    .orderBy((product) => product.id)
    .limit(limit)
    .offset(offset);

  if (search) {
    const idsBySku = await productIdsBySku(db, search);

    query.where((product) =>
      or(
        ilike(product.name, containing(search)),
        ilike(product.slug, containing(search)),
        inArray(product.id, idsBySku),
      ),
    );
  }

  if (active !== undefined) {
    query.where((product) => eq(product.active, active));
  }

  if (soldOut) {
    query.where((_, available) => isNull(available.id));
  }

  for (const [facet, values] of Object.entries(facetValues)) {
    query.where((product) =>
      inArray(product.id, productIdsWith(db, facet, values)),
    );
  }

  const { rows, hasMore } = pageOf(
    await query.select((product) => ({ id: product.id })),
  );

  return { ids: rows.map(({ id }) => id), hasMore };
}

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

import { and, eq, ilike, inArray, type DbContext } from '@tradk/db';

import { containing } from '../../../shared/utils/paging.js';
import { Products, ProductVariants } from '../tables/index.js';
import { productIdsWith } from './productIdsWith.js';

export interface CatalogFilter {
  /** Text to find in the products' names. */
  search?: string;
  /**
   * The codes of facets' values, by the facets' codes: `{ material: ['cotton', 'wool'], brand: ['acme'] }`. A product
   * has to have one of them for each facet.
   */
  facetValues?: Record<string, string[]>;
}

/** A query for the products with a variant that's for sale, each once. */
export function catalogProductIds(
  db: DbContext,
  { search, facetValues = {} }: CatalogFilter,
) {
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
    .groupBy((product) => product.id);

  if (search) {
    query.where((product) => ilike(product.name, containing(search)));
  }

  for (const [facet, values] of Object.entries(facetValues)) {
    query.where((product) =>
      inArray(product.id, productIdsWith(db, facet, values)),
    );
  }

  return query.select((product) => ({ id: product.id }));
}

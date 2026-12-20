import { eq, sql, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { ProductFacetValues } from '../../products/tables/index.js';
import { Facets, FacetValues } from '../tables/index.js';

/** All of them, in their order, with their values, and how many products have any of these. */
export const listFacets = defineAction(async ({ db }) => {
  const facets = await db
    .query(Facets)
    .orderBy((t) => t.sortOrder)
    .with({ values: true });
  const counts = await productCounts(db);

  return facets.map((facet) => ({
    ...facet,
    productCount: counts.get(facet.id) ?? 0,
  }));
});

/** By the facets' ids, without those that no product has. A product with several of the values is one. */
async function productCounts(db: DbContext): Promise<Map<string, number>> {
  const rows = await db
    .query(ProductFacetValues)
    .join(FacetValues, (link, value) => eq(link.facetValueId, value.id))
    .groupBy((_, value) => value.facetId)
    .select((link, value) => ({
      id: value.facetId,
      count: sql<number>`cast(count(distinct ${link.productId}) as integer)`,
    }));

  return new Map(rows.map(({ id, count }) => [id, count]));
}

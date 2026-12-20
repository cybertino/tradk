import { eq, sql, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductFacetValues } from '../../products/tables/index.js';
import { Facets, FacetValues } from '../tables/index.js';

/** With its values, and how many products have each of them, and any of them. */
export const getFacet = defineAction(async ({ db }, id: string) => {
  const facet = await db
    .query(Facets)
    .where((t) => eq(t.id, id))
    .with({ values: true })
    .first();

  const { values, ...columns } = found(facet, Facets, id);
  const counts = await productCounts(db, id);

  return {
    ...columns,
    productCount: await productCount(db, id),
    values: values.map((value) => ({
      ...value,
      productCount: counts.get(value.id) ?? 0,
    })),
  };
});

/** By the values' ids, without those that no product has. */
async function productCounts(
  db: DbContext,
  facetId: string,
): Promise<Map<string, number>> {
  const rows = await db
    .query(ProductFacetValues)
    .join(FacetValues, (link, value) => eq(link.facetValueId, value.id))
    .where((_, value) => eq(value.facetId, facetId))
    .groupBy((link) => link.facetValueId)
    .select((link) => ({
      id: link.facetValueId,
      count: sql<number>`cast(count(*) as integer)`,
    }));

  return new Map(rows.map(({ id, count }) => [id, count]));
}

/** A product with several of the values is one. */
async function productCount(db: DbContext, facetId: string): Promise<number> {
  const row = await db
    .query(ProductFacetValues)
    .join(FacetValues, (link, value) => eq(link.facetValueId, value.id))
    .where((_, value) => eq(value.facetId, facetId))
    .select((link) => ({
      count: sql<number>`cast(count(distinct ${link.productId}) as integer)`,
    }))
    .first();

  return row!.count;
}

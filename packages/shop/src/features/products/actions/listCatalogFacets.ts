import { inArray, sql, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { Facets } from '../../facets/tables/index.js';
import {
  catalogProductIds,
  type CatalogFilter,
} from '../internal/catalogProductIds.js';
import { ProductFacetValues } from '../tables/index.js';

/**
 * What the catalog can be filtered by: the facets and values that its products
 * have, and how many products each value would show. In its own facet, others'
 * values don't change that, as a product only has to have one of them.
 */
export const listCatalogFacets = defineAction(
  async ({ db }, filter: CatalogFilter = {}) => {
    const { search, facetValues = {} } = filter;

    const facets = await db
      .query(Facets)
      .orderBy((t) => t.sortOrder)
      .with({ values: true });

    const inCatalog = await productCounts(db, { search });
    const filtered = await productCounts(db, filter);
    const listed = [];

    for (const { values, ...facet } of facets) {
      const counts = Object.hasOwn(facetValues, facet.code)
        ? await productCounts(db, {
            search,
            facetValues: without(facetValues, facet.code),
          })
        : filtered;

      listed.push({
        ...facet,
        values: values
          .filter(({ id }) => inCatalog.has(id))
          .map((value) => ({
            ...value,
            productCount: counts.get(value.id) ?? 0,
          })),
      });
    }

    return listed.filter(({ values }) => values.length > 0);
  },
);

/** By the values' ids, without those that no product has. */
async function productCounts(
  db: DbContext,
  filter: CatalogFilter,
): Promise<Map<string, number>> {
  const rows = await db
    .query(ProductFacetValues)
    .where((t) => inArray(t.productId, catalogProductIds(db, filter)))
    .groupBy((t) => t.facetValueId)
    .select((t) => ({
      id: t.facetValueId,
      count: sql<number>`cast(count(*) as integer)`,
    }));

  return new Map(rows.map(({ id, count }) => [id, count]));
}

function without(
  facetValues: Record<string, string[]>,
  facetCode: string,
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(facetValues).filter(([code]) => code !== facetCode),
  );
}

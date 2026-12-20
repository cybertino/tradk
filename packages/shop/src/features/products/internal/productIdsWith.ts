import { and, eq, inArray, type DbContext } from '@tradk/db';

import { Facets, FacetValues } from '../../facets/tables/index.js';
import { ProductFacetValues } from '../tables/index.js';

/** A query for the products that have any of a facet's values, by their codes. */
export function productIdsWith(
  db: DbContext,
  facetCode: string,
  valueCodes: string[],
) {
  return db
    .query(ProductFacetValues)
    .join(FacetValues, (link, value) => eq(link.facetValueId, value.id))
    .join(Facets, (_link, value, facet) => eq(value.facetId, facet.id))
    .where((_link, value, facet) =>
      and(eq(facet.code, facetCode), inArray(value.code, valueCodes)),
    )
    .select((link) => ({ id: link.productId }));
}

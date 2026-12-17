import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { ProductFacetValues } from '../tables/index.js';

/** Gives a product these facet values, instead of those it has. They're for filters, not its options. */
export const setProductFacetValues = defineAction(
  async (
    { db },
    {
      productId,
      facetValueIds,
    }: { productId: string; facetValueIds: string[] },
  ) => {
    await db
      .delete(ProductFacetValues)
      .where((t) => eq(t.productId, productId));

    if (facetValueIds.length === 0) {
      return;
    }

    await db.insert(ProductFacetValues).values(
      [...new Set(facetValueIds)].map((facetValueId) => ({
        productId,
        facetValueId,
      })),
    );
  },
);

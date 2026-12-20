import { and, eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { createFacetValue } from '../../facets/actions/createFacetValue.js';
import { FacetValues } from '../../facets/tables/index.js';
import { ProductFacetValues } from '../tables/index.js';

/** A value that a facet has, or one to add to the facet. */
export type FacetValueChoice = { id: string } | NewValueOfFacet;

interface NewValueOfFacet {
  facetId: string;
  /** Unique in the facet. If it has one with this code by now, that's taken. */
  code: string;
  name: string;
}

/** Gives a product these facet values, instead of those it has. They're for filters, not its options. */
export const setProductFacetValues = defineAction(
  async (
    { db },
    {
      productId,
      facetValues,
    }: { productId: string; facetValues: FacetValueChoice[] },
  ) => {
    const ids = new Set<string>();

    // One by one, as each new one is placed after the one before
    for (const choice of facetValues) {
      ids.add('id' in choice ? choice.id : await valueIdOf(db, choice));
    }

    await db
      .delete(ProductFacetValues)
      .where((t) => eq(t.productId, productId));

    if (ids.size === 0) {
      return;
    }

    await db
      .insert(ProductFacetValues)
      .values([...ids].map((facetValueId) => ({ productId, facetValueId })));
  },
);

async function valueIdOf(
  db: DbContext,
  value: NewValueOfFacet,
): Promise<string> {
  const existing = await db
    .query(FacetValues)
    .where((t) => and(eq(t.facetId, value.facetId), eq(t.code, value.code)))
    .first();

  return (existing ?? (await createFacetValue(value))).id;
}

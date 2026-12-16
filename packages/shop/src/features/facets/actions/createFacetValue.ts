import { eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { FacetValues } from '../tables/index.js';

export interface NewFacetValue {
  facetId: string;
  /** Unique in the facet. */
  code: string;
  name: string;
  description?: string | null;
  /** Last in the facet if left out. */
  sortOrder?: number;
}

export const createFacetValue = defineAction(async ({ db }, params: NewFacetValue) => {
  const sortOrder = params.sortOrder ?? (await nextSortOrder(db, params.facetId));

  const [value] = await db
    .insert(FacetValues)
    .values({ ...params, sortOrder })
    .returning((t) => ({ id: t.id }));

  return value!;
});

async function nextSortOrder(db: DbContext, facetId: string): Promise<number> {
  const last = await db
    .query(FacetValues)
    .where((value) => eq(value.facetId, facetId))
    .orderBy((value) => value.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

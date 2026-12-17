import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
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

export const createFacetValue = defineAction(
  async ({ db }, params: NewFacetValue) => {
    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: FacetValues,
        where: eq(columnsOf(FacetValues).facetId, params.facetId),
      }));

    const [value] = await db
      .insert(FacetValues)
      .values({ ...params, sortOrder })
      .returning((t) => ({ id: t.id }));

    return value!;
  },
);

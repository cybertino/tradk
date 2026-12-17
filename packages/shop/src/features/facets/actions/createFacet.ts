import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { Facets } from '../tables/facets.table.js';

export interface NewFacet {
  code: string;
  name: string;
  description?: string | null;
  /** Last if left out. */
  sortOrder?: number;
}

export const createFacet = defineAction(async ({ db }, params: NewFacet) => {
  const sortOrder =
    params.sortOrder ?? (await nextSortOrder({ table: Facets }));

  const [facet] = await db
    .insert(Facets)
    .values({ ...params, sortOrder })
    .returning((t) => ({ id: t.id }));

  return facet!;
});

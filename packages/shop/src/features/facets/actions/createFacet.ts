import type { DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { Facets } from '../tables/facets.table.js';

export interface NewFacet {
  code: string;
  name: string;
  description?: string | null;
  /** Last if left out. */
  sortOrder?: number;
}

export const createFacet = defineAction(async ({ db }, params: NewFacet) => {
  const sortOrder = params.sortOrder ?? (await nextSortOrder(db));

  const [facet] = await db
    .insert(Facets)
    .values({ ...params, sortOrder })
    .returning((t) => ({ id: t.id }));

  return facet!;
});

async function nextSortOrder(db: DbContext): Promise<number> {
  const last = await db
    .query(Facets)
    .orderBy((facet) => facet.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

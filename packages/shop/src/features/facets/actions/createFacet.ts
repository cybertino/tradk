import type { NewRowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import { Facets } from '../tables/facets.table.js';

export type NewFacet = NewRowOf<typeof Facets>;

export const createFacet = defineAction(async ({ db }, params: NewFacet) => {
  await db.insert(Facets).values(params);
});

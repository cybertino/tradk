import type { NewRowOf } from '@tradk/db';
import { defineFn } from '@tradk/module';
import { Facets } from '../tables/facets.table.js';

export type NewFacet = NewRowOf<typeof Facets>;

export const createFacet = defineFn(async ({ db }, params: NewFacet) => {
  await db.insert(Facets).values(params);
});

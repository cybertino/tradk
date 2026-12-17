import { defineAction } from '@tradk/framework';

import { Facets } from '../tables/index.js';

/** All of them, in their order, with their values. */
export const listFacets = defineAction(async ({ db }) => {
  return await db
    .query(Facets)
    .orderBy((t) => t.sortOrder)
    .with({ values: true });
});

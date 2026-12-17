import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { Facets } from '../tables/index.js';

/** Puts the facets in the order of `ids`, which has all of them. */
export const reorderFacets = defineAction(async ({ db }, ids: string[]) => {
  const current = await db
    .query(Facets)
    .orderBy((t) => t.id)
    .forUpdate();

  for (const { id, sortOrder } of renumbered(
    current.map((row) => row.id),
    ids,
  )) {
    await db
      .update(Facets)
      .set({ sortOrder })
      .where((t) => eq(t.id, id));
  }
});

import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { FacetValues } from '../tables/index.js';

/** Puts a facet's values in the order of `ids`, which has all of them. */
export const reorderFacetValues = defineAction(
  async ({ db }, params: { facetId: string; ids: string[] }) => {
    const current = await db
      .query(FacetValues)
      .where((t) => eq(t.facetId, params.facetId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      params.ids,
    )) {
      await db
        .update(FacetValues)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

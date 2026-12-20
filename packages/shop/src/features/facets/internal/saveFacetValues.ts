import { eq, inArray } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  renumbered,
  SORT_ORDER_STEP,
} from '../../../shared/utils/sortOrder.js';
import { FacetValues } from '../tables/index.js';

export interface FacetValueInput {
  /** The value it is. A new one without it. */
  id?: string;
  /** Unique in the facet. */
  code: string;
  name: string;
}

interface SavedFacetValues {
  facetId: string;
  /** All that the facet will have, in the order to show them. */
  values: FacetValueInput[];
  /** Those to delete, also from products. */
  deletedIds?: string[];
}

/**
 * Changes, adds and deletes a facet's values at once. One that's neither given
 * nor to be deleted is an error, as someone may have added it in the meantime.
 */
export const saveFacetValues = defineAction(
  async ({ db }, { facetId, values, deletedIds = [] }: SavedFacetValues) => {
    const current = await db
      .query(FacetValues)
      .where((t) => eq(t.facetId, facetId))
      .orderBy((t) => t.id)
      .forUpdate();

    const left = current
      .map(({ id }) => id)
      .filter((id) => !deletedIds.includes(id));
    const given = values.flatMap(({ id }) => id ?? []);

    // Only to check them: new ones are between them
    renumbered(left, given);

    const deleted = current
      .map(({ id }) => id)
      .filter((id) => deletedIds.includes(id));

    if (deleted.length > 0) {
      await db.delete(FacetValues).where((t) => inArray(t.id, deleted));
    }

    for (const [i, { id, code, name }] of values.entries()) {
      const columns = { code, name, sortOrder: (i + 1) * SORT_ORDER_STEP };

      if (id === undefined) {
        await db.insert(FacetValues).values({ ...columns, facetId });
      } else {
        await db
          .update(FacetValues)
          .set(columns)
          .where((t) => eq(t.id, id));
      }
    }
  },
);

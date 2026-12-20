import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import {
  saveFacetValues,
  type FacetValueInput,
} from '../internal/saveFacetValues.js';
import { Facets } from '../tables/index.js';
import type { NewFacet } from './createFacet.js';

export type FacetChanges = Partial<Omit<NewFacet, 'values'>> & {
  id: string;
  /** All that it will have, in the order to show them. Those without an id are new. */
  values?: FacetValueInput[];
  /** With `values`: those to delete, also from products. */
  deletedValueIds?: string[];
};

/** Changes the given fields, and leaves the others. */
export const updateFacet = defineAction(
  async ({ db }, { id, values, deletedValueIds, ...changes }: FacetChanges) => {
    const [updated] = await db
      .update(Facets)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    const facet = found(updated, Facets, id);

    if (values) {
      await saveFacetValues({
        facetId: id,
        values,
        deletedIds: deletedValueIds,
      });
    }

    return facet;
  },
);

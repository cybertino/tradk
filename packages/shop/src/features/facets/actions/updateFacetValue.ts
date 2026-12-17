import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { FacetValues } from '../tables/index.js';
import type { NewFacetValue } from './createFacetValue.js';

export type FacetValueChanges = Partial<Omit<NewFacetValue, 'facetId'>> & {
  id: string;
};

/** Changes the given fields, and leaves the others. */
export const updateFacetValue = defineAction(
  async ({ db }, { id, ...changes }: FacetValueChanges) => {
    const [updated] = await db
      .update(FacetValues)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, FacetValues, id);
  },
);

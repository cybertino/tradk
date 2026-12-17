import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Facets } from '../tables/index.js';
import type { NewFacet } from './createFacet.js';

export type FacetChanges = Partial<NewFacet> & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateFacet = defineAction(
  async ({ db }, { id, ...changes }: FacetChanges) => {
    const [updated] = await db
      .update(Facets)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, Facets, id);
  },
);

import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Facets, FacetValues } from '../tables/index.js';

/** Deletes a facet with its values, also from products. */
export const deleteFacet = defineAction(async ({ db }, id: string) => {
  await db.delete(FacetValues).where((t) => eq(t.facetId, id));

  const [deleted] = await db
    .delete(Facets)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, Facets, id);
});

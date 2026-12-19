import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { FacetValues } from '../tables/index.js';

/** Deletes a value, also from products. */
export const deleteFacetValue = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(FacetValues)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, FacetValues, id);
});

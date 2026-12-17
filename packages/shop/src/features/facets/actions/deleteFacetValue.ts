import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { VariantFacetValues } from '../../products/tables/index.js';
import { FacetValues } from '../tables/index.js';

/** Deletes a value, also from products. Not while variants have it as an option. */
export const deleteFacetValue = defineAction(async ({ db }, id: string) => {
  const variant = await db
    .query(VariantFacetValues)
    .where((t) => eq(t.facetValueId, id))
    .first();

  if (variant) {
    throw shopError(
      'FACET_VALUE_IN_USE',
      `Facet value "${id}" is an option of variants, so it can't be deleted.`,
    );
  }

  const [deleted] = await db
    .delete(FacetValues)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, FacetValues, id);
});

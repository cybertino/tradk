import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { ProductOptions } from '../../products/tables/index.js';
import { Facets, FacetValues } from '../tables/index.js';

/** Deletes a facet with its values, also from products. Not while it's an option of a product. */
export const deleteFacet = defineAction(async ({ db }, id: string) => {
  const option = await db
    .query(ProductOptions)
    .where((t) => eq(t.facetId, id))
    .first();

  if (option) {
    throw shopError(
      'FACET_IN_USE',
      `Facet "${id}" is an option of products, so it can't be deleted.`,
    );
  }

  await db.delete(FacetValues).where((t) => eq(t.facetId, id));

  const [deleted] = await db
    .delete(Facets)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, Facets, id);
});

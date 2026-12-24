import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Products } from '../tables/index.js';

/** With its images, its facet values, its variants, and its options, shared ones and its own, with all values there are. */
export const getProduct = defineAction(async ({ db }, id: string) => {
  const product = await db
    .query(Products)
    .where((t) => eq(t.id, id))
    .with({
      images: { with: { asset: true } },
      facetValues: true,
      variants: { with: { optionValues: true } },
      options: { with: { option: { with: { values: true } } } },
    })
    .first();

  return found(product, Products, id);
});

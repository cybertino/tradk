import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Products } from '../tables/index.js';

/** Deletes a product with its variants and images. To only hide it, set `active` to `false`. */
export const deleteProduct = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(Products)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, Products, id);
});

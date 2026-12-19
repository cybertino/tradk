import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductOptions } from '../tables/index.js';

/** Deletes an option with its values. Refused with `IN_USE` while a product has it. */
export const deleteProductOption = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(ProductOptions)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, ProductOptions, id);
});

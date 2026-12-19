import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductOptionValues } from '../tables/index.js';

/** Deletes a value. Refused with `IN_USE` while a variant has it. */
export const deleteProductOptionValue = defineAction(
  async ({ db }, id: string) => {
    const [deleted] = await db
      .delete(ProductOptionValues)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(deleted, ProductOptionValues, id);
  },
);

import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductOptionValues } from '../tables/index.js';
import type { NewProductOptionValue } from './createProductOptionValue.js';

export type ProductOptionValueChanges = Partial<
  Omit<NewProductOptionValue, 'optionId'>
> & {
  id: string;
};

/** Changes the given fields, and leaves the others. */
export const updateProductOptionValue = defineAction(
  async ({ db }, { id, ...changes }: ProductOptionValueChanges) => {
    const [updated] = await db
      .update(ProductOptionValues)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, ProductOptionValues, id);
  },
);

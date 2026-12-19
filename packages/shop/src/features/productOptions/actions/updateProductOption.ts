import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { checkOptionCode } from '../internal/checkOptionCode.js';
import { ProductOptions } from '../tables/index.js';
import type { NewProductOption } from './createProductOption.js';

export type ProductOptionChanges = Partial<Omit<NewProductOption, 'values'>> & {
  id: string;
};

/**
 * Changes the given fields, and leaves the others. A shared one changes for all products.
 * Refused with `ALREADY_EXISTS` if one of them has another option with the new code.
 */
export const updateProductOption = defineAction(
  async ({ db }, { id, ...changes }: ProductOptionChanges) => {
    const [updated] = await db
      .update(ProductOptions)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    const option = found(updated, ProductOptions, id);

    if (changes.code !== undefined) {
      await checkOptionCode({ id, code: changes.code });
    }

    return option;
  },
);

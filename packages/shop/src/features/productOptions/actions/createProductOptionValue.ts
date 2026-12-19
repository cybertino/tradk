import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { ProductOptionValues } from '../tables/index.js';

export interface NewProductOptionValue {
  optionId: string;
  /** Unique in the option. */
  code: string;
  name: string;
  /** Last in the option if left out. */
  sortOrder?: number;
}

export const createProductOptionValue = defineAction(
  async ({ db }, params: NewProductOptionValue) => {
    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: ProductOptionValues,
        where: eq(columnsOf(ProductOptionValues).optionId, params.optionId),
      }));

    const [value] = await db
      .insert(ProductOptionValues)
      .values({ ...params, sortOrder })
      .returning((t) => ({ id: t.id }));

    return value!;
  },
);

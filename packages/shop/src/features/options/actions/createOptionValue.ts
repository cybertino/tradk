import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { OptionValues } from '../tables/index.js';

export interface NewOptionValue {
  optionId: string;
  /** Unique in the option. */
  code: string;
  name: string;
  /** Last in the option if left out. */
  sortOrder?: number;
}

export const createOptionValue = defineAction(
  async ({ db }, params: NewOptionValue) => {
    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: OptionValues,
        where: eq(columnsOf(OptionValues).optionId, params.optionId),
      }));

    const [value] = await db
      .insert(OptionValues)
      .values({ ...params, sortOrder })
      .returning((t) => ({ id: t.id }));

    return value!;
  },
);

import { columnsOf, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { insertOption, type OptionInput } from '../internal/insertOption.js';
import { Options } from '../tables/index.js';

export interface NewOption extends OptionInput {
  /** Last if left out. */
  sortOrder?: number;
}

/** Creates an option for any product. One for a single product is created with it, in `createProduct()`. */
export const createOption = defineAction(async (_, params: NewOption) => {
  const sortOrder =
    params.sortOrder ??
    (await nextSortOrder({
      table: Options,
      where: isNull(columnsOf(Options).productId),
    }));

  const { id } = await insertOption({ ...params, sortOrder });

  return { id };
});

import { columnsOf, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import {
  insertProductOption,
  type ProductOptionInput,
} from '../internal/insertProductOption.js';
import { ProductOptions } from '../tables/index.js';

export interface NewProductOption extends ProductOptionInput {
  /** Last if left out. */
  sortOrder?: number;
}

/** Creates an option for any product. One for a single product is created with it, in `createProduct()`. */
export const createProductOption = defineAction(
  async (_, params: NewProductOption) => {
    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: ProductOptions,
        where: isNull(columnsOf(ProductOptions).productId),
      }));

    const { id } = await insertProductOption({ ...params, sortOrder });

    return { id };
  },
);

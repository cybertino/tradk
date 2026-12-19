import { and, eq, inArray } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { ProductOptionLinks } from '../../products/tables/index.js';
import { ProductOptions } from '../tables/index.js';
import { optionCodeTaken } from '../utils/optionCodeTaken.js';

/** Checks an option's new code, once it's stored: no product that has the option can have another with it. */
export const checkOptionCode = defineAction(
  async ({ db }, { id, code }: { id: string; code: string }) => {
    const products = await db
      .query(ProductOptionLinks)
      .where((t) => eq(t.optionId, id));

    // Another option of the products that gets the same code at the same time waits
    const options = await db
      .query(ProductOptionLinks)
      .where((t) =>
        inArray(
          t.productId,
          products.map(({ productId }) => productId),
        ),
      )
      .orderBy((t) => t.productId)
      .orderBy((t) => t.optionId)
      .forUpdate();

    const others = options
      .map(({ optionId }) => optionId)
      .filter((optionId) => optionId !== id);

    const repeated = await db
      .query(ProductOptions)
      .where((t) => and(inArray(t.id, [...new Set(others)]), eq(t.code, code)))
      .first();

    if (repeated) {
      throw optionCodeTaken(code);
    }
  },
);

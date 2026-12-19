import { eq, inArray } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/utils/shopError.js';
import { ProductOptionValues } from '../../productOptions/tables/index.js';
import { ProductOptionLinks, VariantOptionValues } from '../tables/index.js';

/**
 * Checks that there's exactly one value for each of the product's options.
 * The options stay as they are until the action ends (`customizeProductOption()` waits).
 */
export const checkOptionValues = defineAction(
  async ({ db }, { productId, ids }: { productId: string; ids: string[] }) => {
    const options = await db
      .query(ProductOptionLinks)
      .where((option) => eq(option.productId, productId))
      .orderBy((option) => option.optionId)
      .forUpdate();
    const values = await db
      .query(ProductOptionValues)
      .where((value) => inArray(value.id, ids));

    const complete = options.every((option) =>
      values.some((value) => value.optionId === option.optionId),
    );

    if (
      !complete ||
      ids.length !== options.length ||
      values.length !== options.length
    ) {
      throw shopError(
        'VARIANT_OPTIONS_INVALID',
        "A variant needs exactly one value for each of its product's options.",
      );
    }
  },
);

/** Stores a variant's option values, which has none yet. */
export const addOptionValues = defineAction(
  async ({ db }, { variantId, ids }: { variantId: string; ids: string[] }) => {
    if (ids.length === 0) {
      return;
    }

    await db
      .insert(VariantOptionValues)
      .values(ids.map((optionValueId) => ({ variantId, optionValueId })));
  },
);

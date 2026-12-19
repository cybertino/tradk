import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { shopError } from '../../../shared/utils/shopError.js';
import {
  addOptionValues,
  checkOptionValues,
} from '../internal/optionValues.js';
import { ProductVariants } from '../tables/index.js';
import { optionsKeyOf } from '../utils/optionsKey.js';

export interface NewProductVariant {
  productId: string;
  sku: string;
  name?: string | null;
  /** In the currency's smallest unit, e.g. cents. */
  price: number;
  compareAtPrice?: number | null;
  /** `null`, or left out: not tracked. */
  stock?: number | null;
  active?: boolean;
  unavailable?: boolean;
  /** Last in the product if left out. */
  sortOrder?: number;
  /** A value (the id in `ProductOptionValues`) for each of the product's options. */
  optionValueIds?: string[];
}

/** Adds a variant to a product. Its options have to differ from the other variants'. */
export const createProductVariant = defineAction(
  async ({ db }, params: NewProductVariant) => {
    const { optionValueIds = [], ...columns } = params;
    const { productId, sku } = params;

    await checkOptionValues({ productId, ids: optionValueIds });

    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: ProductVariants,
        where: eq(columnsOf(ProductVariants).productId, productId),
      }));
    const unique = columnsOf(ProductVariants);

    const [variant] = await db
      .insert(ProductVariants)
      .values({
        ...columns,
        sortOrder,
        optionsKey: optionsKeyOf(optionValueIds),
      })
      .onConflictDoNothing({ target: [unique.productId, unique.optionsKey] })
      .returning((t) => ({ id: t.id }));

    if (!variant) {
      throw shopError(
        'VARIANT_OPTIONS_TAKEN',
        `Can't create variant "${sku}": the product already has one with the same options.`,
      );
    }

    await addOptionValues({ variantId: variant.id, ids: optionValueIds });

    return variant;
  },
);

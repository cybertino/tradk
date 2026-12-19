import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/utils/shopError.js';
import {
  addProductOptions,
  type ProductOptionChoice,
  type ProductOption,
} from '../internal/addProductOptions.js';
import { Products } from '../tables/index.js';
import {
  createProductImage,
  type NewProductImage,
} from './createProductImage.js';
import {
  createProductVariant,
  type NewProductVariant,
} from './createProductVariant.js';

type Variant = Omit<NewProductVariant, 'productId' | 'optionValueIds'> & {
  /** A value for each of the product's options, by their codes: `{ color: 'red', size: 'm' }`. */
  options?: Record<string, string>;
};

export interface NewProduct {
  name: string;
  /** Its address in the shop, e.g. `red-mug`. */
  slug: string;
  description?: string | null;
  active?: boolean;
  /** In the order to show: the first one stands for the product. */
  images?: Pick<NewProductImage, 'url' | 'alt'>[];
  /** What its variants differ by, in the order to show: shared options, and new ones that only it has. */
  options?: ProductOptionChoice[];
  /** At least one: variants are what's sold. Without options, exactly one. */
  variants: [Variant, ...Variant[]];
}

/** Creates a product with its images, its own options and its variants, which are sorted as given. */
export const createProduct = defineAction(
  async ({ db }, params: NewProduct) => {
    const { images = [], options = [], variants, ...columns } = params;

    if (variants.length === 0) {
      throw new Error(`Product "${params.slug}" needs at least one variant.`);
    }

    const [product] = await db
      .insert(Products)
      .values(columns)
      .returning((t) => ({ id: t.id }));

    const { id } = product!;
    for (const [sortOrder, image] of images.entries()) {
      await createProductImage({ ...image, productId: id, sortOrder });
    }

    const productOptions = await addProductOptions({ productId: id, options });

    // One by one, as each is placed after the one before
    for (const { options: chosen = {}, ...variant } of variants) {
      await createProductVariant({
        ...variant,
        productId: id,
        optionValueIds: valueIdsOf(productOptions, chosen),
      });
    }

    return { id };
  },
);

/** The ids of the values with these codes. Whether each option has one is checked with the variant. */
function valueIdsOf(
  options: ProductOption[],
  chosen: Record<string, string>,
): string[] {
  return Object.entries(chosen).map(([optionCode, valueCode]) => {
    const value = options
      .find(({ code }) => code === optionCode)
      ?.values.find(({ code }) => code === valueCode);

    if (!value) {
      throw shopError(
        'VARIANT_OPTIONS_INVALID',
        `The product has no option "${optionCode}" with the value "${valueCode}".`,
      );
    }

    return value.id;
  });
}

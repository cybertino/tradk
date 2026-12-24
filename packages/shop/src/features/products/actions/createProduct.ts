import { defineAction } from '@tradk/framework';

import {
  addProductOptions,
  type ProductOptionChoice,
} from '../internal/addProductOptions.js';
import { Products } from '../tables/index.js';
import { chosenValueIds } from '../utils/chosenValueIds.js';
import {
  createProductImage,
  type NewProductImage,
} from './createProductImage.js';
import {
  createProductVariant,
  type NewProductVariant,
} from './createProductVariant.js';
import {
  setProductFacetValues,
  type FacetValueChoice,
} from './setProductFacetValues.js';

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
  images?: Pick<NewProductImage, 'assetId' | 'alt'>[];
  /** What its variants differ by, in the order to show: shared options, and new ones that only it has. */
  options?: ProductOptionChoice[];
  /** What describes it, for the catalog's filters. */
  facetValues?: FacetValueChoice[];
  /** At least one: variants are what's sold. Without options, exactly one. */
  variants: [Variant, ...Variant[]];
}

/** Creates a product with its images, its own options and its variants, which are sorted as given. */
export const createProduct = defineAction(
  async ({ db }, params: NewProduct) => {
    const {
      images = [],
      options = [],
      facetValues = [],
      variants,
      ...columns
    } = params;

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

    await setProductFacetValues({ productId: id, facetValues });

    const productOptions = await addProductOptions({ productId: id, options });

    // One by one, as each is placed after the one before
    for (const { options: chosen = {}, ...variant } of variants) {
      await createProductVariant({
        ...variant,
        productId: id,
        optionValueIds: chosenValueIds(productOptions, chosen),
      });
    }

    return { id };
  },
);

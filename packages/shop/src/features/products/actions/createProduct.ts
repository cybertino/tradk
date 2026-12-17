import { type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SORT_ORDER_STEP } from '../../../shared/utils/sortOrder.js';
import { ProductOptions, Products } from '../tables/index.js';
import {
  createProductVariant,
  type NewProductVariant,
} from './createProductVariant.js';

type Variant = Omit<NewProductVariant, 'productId'>;

export interface NewProduct {
  name: string;
  /** Its address in the shop, e.g. `red-mug`. */
  slug: string;
  description?: string | null;
  active?: boolean;
  /** The facets that tell its variants apart, in the order to show them. */
  optionFacetIds?: string[];
  /** At least one: variants are what's sold. Without options, exactly one. */
  variants: [Variant, ...Variant[]];
}

/** Creates a product with its variants, which are sorted as given. */
export const createProduct = defineAction(
  async ({ db }, params: NewProduct) => {
    const { optionFacetIds = [], variants, ...columns } = params;

    if (variants.length === 0) {
      throw new Error(`Product "${params.slug}" needs at least one variant.`);
    }

    const [product] = await db
      .insert(Products)
      .values(columns)
      .returning((t) => ({ id: t.id }));

    const { id } = product!;

    await addOptions(db, id, optionFacetIds);

    // One by one, as each is placed after the one before
    for (const variant of variants) {
      await createProductVariant({ ...variant, productId: id });
    }

    return { id };
  },
);

async function addOptions(
  db: DbContext,
  productId: string,
  facetIds: string[],
): Promise<void> {
  if (facetIds.length === 0) {
    return;
  }

  await db.insert(ProductOptions).values(
    facetIds.map((facetId, i) => ({
      productId,
      facetId,
      sortOrder: (i + 1) * SORT_ORDER_STEP,
    })),
  );
}

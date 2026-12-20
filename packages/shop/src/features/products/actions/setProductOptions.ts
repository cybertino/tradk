import { and, eq, inArray, notInArray, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { renumbered } from '../../../shared/utils/sortOrder.js';
import type { OwnOptionInput } from '../../productOptions/internal/saveOwnOption.js';
import { ProductOptions } from '../../productOptions/tables/index.js';
import {
  addProductOptions,
  type ProductOption,
  type ProductOptionChoice,
} from '../internal/addProductOptions.js';
import {
  addOptionValues,
  checkOptionValues,
} from '../internal/optionValues.js';
import {
  ProductOptionLinks,
  Products,
  ProductVariants,
  VariantOptionValues,
} from '../tables/index.js';
import { chosenValueIds } from '../utils/chosenValueIds.js';
import { optionsKeyOf } from '../utils/optionsKey.js';
import type { NewProduct } from './createProduct.js';
import { createProductVariant } from './createProductVariant.js';

export interface ProductOptionsChange {
  productId: string;
  /**
   * All that it will have, in the order to show: shared ones, its own ones by
   * their ids, and new ones. Its own ones that are left out are deleted.
   */
  options: (ProductOptionChoice | OwnOptionInput)[];
  /** The variants that stay, with a value for each option, by their codes. */
  variants: { id: string; options: Record<string, string> }[];
  newVariants?: NewProduct['variants'][number][];
  deletedVariantIds?: string[];
}

/**
 * Changes what a product's variants differ by, and the variants with it, as
 * each needs a value for each option. A variant that's neither given nor to be
 * deleted is an error, as someone may have added it in the meantime.
 */
export const setProductOptions = defineAction(
  async (
    { db },
    {
      productId,
      options,
      variants,
      newVariants = [],
      deletedVariantIds = [],
    }: ProductOptionsChange,
  ) => {
    if (variants.length + newVariants.length === 0) {
      throw shopError('LAST_VARIANT', 'A product needs at least one variant.');
    }

    await lockProduct(db, productId);
    await checkVariants(db, productId, variants, deletedVariantIds);
    await detachOptions(db, productId);

    await db
      .delete(ProductVariants)
      .where((t) =>
        and(eq(t.productId, productId), inArray(t.id, deletedVariantIds)),
      );

    await deleteOtherOwnOptions(db, productId, options);

    const saved = await addProductOptions({ productId, options });

    for (const variant of variants) {
      await attachVariant(db, productId, variant, saved);
    }

    // One by one, as each is placed after the one before
    for (const { options: chosen = {}, ...variant } of newVariants) {
      await createProductVariant({
        ...variant,
        productId,
        optionValueIds: chosenValueIds(saved, chosen),
      });
    }
  },
);

/** Others who change its options or variants wait. */
async function lockProduct(db: DbContext, productId: string): Promise<void> {
  const [product] = await db
    .query(Products)
    .where((t) => eq(t.id, productId))
    .forUpdate();

  found(product, Products, productId);

  await db
    .query(ProductOptionLinks)
    .where((t) => eq(t.productId, productId))
    .orderBy((t) => t.optionId)
    .forUpdate();
}

async function checkVariants(
  db: DbContext,
  productId: string,
  variants: ProductOptionsChange['variants'],
  deletedIds: string[],
): Promise<void> {
  const current = await db
    .query(ProductVariants)
    .where((t) => eq(t.productId, productId))
    .orderBy((t) => t.id)
    .forUpdate();

  // Only to check them: they keep their order
  renumbered(
    current.map(({ id }) => id).filter((id) => !deletedIds.includes(id)),
    variants.map(({ id }) => id),
  );
}

/** Until they get new ones, the variants have no values, and keys that no other has. */
async function detachOptions(db: DbContext, productId: string): Promise<void> {
  const variants = await db
    .query(ProductVariants)
    .where((t) => eq(t.productId, productId));

  await db.delete(VariantOptionValues).where((t) =>
    inArray(
      t.variantId,
      variants.map(({ id }) => id),
    ),
  );
  await db.delete(ProductOptionLinks).where((t) => eq(t.productId, productId));

  for (const { id } of variants) {
    await db
      .update(ProductVariants)
      .set({ optionsKey: id })
      .where((t) => eq(t.id, id));
  }
}

async function deleteOtherOwnOptions(
  db: DbContext,
  productId: string,
  options: ProductOptionsChange['options'],
): Promise<void> {
  const kept = options.flatMap((option) => ('id' in option ? option.id : []));

  await db
    .delete(ProductOptions)
    .where((t) => and(eq(t.productId, productId), notInArray(t.id, kept)));
}

async function attachVariant(
  db: DbContext,
  productId: string,
  { id, options: chosen }: ProductOptionsChange['variants'][number],
  options: ProductOption[],
): Promise<void> {
  const ids = chosenValueIds(options, chosen);
  const optionsKey = optionsKeyOf(ids);

  await checkOptionValues({ productId, ids });

  const other = await db
    .query(ProductVariants)
    .where((t) => and(eq(t.productId, productId), eq(t.optionsKey, optionsKey)))
    .first();

  if (other) {
    throw shopError(
      'VARIANT_OPTIONS_TAKEN',
      `Variant "${other.sku}" of the product gets the same options.`,
    );
  }

  await db
    .update(ProductVariants)
    .set({ optionsKey })
    .where((t) => eq(t.id, id));
  await addOptionValues({ variantId: id, ids });
}

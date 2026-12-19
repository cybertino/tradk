import { and, eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found, notFound } from '../../../shared/utils/found.js';
import { insertProductOption } from '../../productOptions/internal/insertProductOption.js';
import { ProductOptions } from '../../productOptions/tables/index.js';
import {
  ProductOptionLinks,
  ProductVariants,
  VariantOptionValues,
} from '../tables/index.js';
import { optionsKeyOf } from '../utils/optionsKey.js';

/**
 * Replaces a shared option of a product with a copy that only the product has,
 * so its values can be changed without changing other products. Its variants
 * get the copy's values. Later changes of the shared one don't reach the copy.
 *
 * Returns the copy's id, or the same one if the option is the product's own already.
 */
export const customizeProductOption = defineAction(
  async (
    { db },
    { productId, optionId }: { productId: string; optionId: string },
  ) => {
    await lockProductOption(db, productId, optionId);

    const row = await db
      .query(ProductOptions)
      .where((t) => eq(t.id, optionId))
      .with({ values: true })
      .first();

    const option = found(row, ProductOptions, optionId);

    if (option.productId !== null) {
      return { id: option.id };
    }

    const copy = await insertProductOption({
      productId,
      code: option.code,
      name: option.name,
      values: option.values,
    });

    await db
      .update(ProductOptionLinks)
      .set({ optionId: copy.id })
      .where((t) => and(eq(t.productId, productId), eq(t.optionId, optionId)));

    await moveVariants(db, productId, newIdsOf(option.values, copy.values));

    return { id: copy.id };
  },
);

/** Variants that are created or changed at the same time wait, or they could keep the shared values. */
async function lockProductOption(
  db: DbContext,
  productId: string,
  optionId: string,
): Promise<void> {
  const options = await db
    .query(ProductOptionLinks)
    .where((t) => eq(t.productId, productId))
    .orderBy((t) => t.optionId)
    .forUpdate();

  if (!options.some((option) => option.optionId === optionId)) {
    throw notFound(ProductOptions, optionId);
  }
}

interface Value {
  id: string;
  code: string;
}

/** The ids of the copied values, by those of the values they were copied from. */
function newIdsOf(values: Value[], copies: Value[]): Map<string, string> {
  const byCode = new Map(copies.map(({ id, code }) => [code, id]));

  return new Map(values.map(({ id, code }) => [id, byCode.get(code)!]));
}

/** Gives the product's variants the new values instead of the old ones. */
async function moveVariants(
  db: DbContext,
  productId: string,
  newIds: Map<string, string>,
): Promise<void> {
  const variants = await db
    .query(ProductVariants)
    .where((t) => eq(t.productId, productId))
    .orderBy((t) => t.id)
    .forUpdate();

  for (const { id } of variants) {
    await moveVariant(db, id, newIds);
  }
}

async function moveVariant(
  db: DbContext,
  variantId: string,
  newIds: Map<string, string>,
): Promise<void> {
  const values = await db
    .query(VariantOptionValues)
    .where((t) => eq(t.variantId, variantId));

  const oldIds = values.map((value) => value.optionValueId);
  const moved = oldIds.filter((id) => newIds.has(id));

  for (const id of moved) {
    await db
      .update(VariantOptionValues)
      .set({ optionValueId: newIds.get(id)! })
      .where((t) => and(eq(t.variantId, variantId), eq(t.optionValueId, id)));
  }

  await db
    .update(ProductVariants)
    .set({ optionsKey: optionsKeyOf(oldIds.map((id) => newIds.get(id) ?? id)) })
    .where((t) => eq(t.id, variantId));
}

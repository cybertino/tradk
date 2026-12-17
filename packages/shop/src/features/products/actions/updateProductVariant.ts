import { and, eq, ne, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { shopError } from '../../../shared/shopError.js';
import { addOptionValues, findOptionValues, optionsKeyOf } from '../optionValues.js';
import { ProductVariants, VariantFacetValues } from '../tables/index.js';
import type { NewProductVariant } from './createProductVariant.js';

export type ProductVariantChanges = Partial<Omit<NewProductVariant, 'productId'>> & { id: string };

/** Changes the given fields, and leaves the others. `optionValueIds` replaces all its option values. */
export const updateProductVariant = defineAction(async ({ db }, params: ProductVariantChanges) => {
  const { id, optionValueIds, ...changes } = params;

  if (optionValueIds) {
    await changeOptionValues(db, id, optionValueIds);
  }

  const [updated] = await db
    .update(ProductVariants)
    .set(changes)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(updated, 'Product variant', id);
});

async function changeOptionValues(db: DbContext, id: string, optionValueIds: string[]): Promise<void> {
  const row = await db
    .query(ProductVariants)
    .where((t) => eq(t.id, id))
    .first();

  const { productId } = found(row, 'Product variant', id);
  const values = await findOptionValues(db, productId, optionValueIds);
  const optionsKey = optionsKeyOf(values);

  await checkOptionsAreFree(db, { id, productId, optionsKey });

  await db
    .update(ProductVariants)
    .set({ optionsKey })
    .where((t) => eq(t.id, id));

  await db.delete(VariantFacetValues).where((t) => eq(t.variantId, id));
  await addOptionValues(db, id, values);
}

/** Only for a clear message: the unique constraint is what prevents it. */
async function checkOptionsAreFree(
  db: DbContext,
  { id, productId, optionsKey }: { id: string; productId: string; optionsKey: string },
): Promise<void> {
  const other = await db
    .query(ProductVariants)
    .where((t) => and(eq(t.productId, productId), eq(t.optionsKey, optionsKey), ne(t.id, id)))
    .first();

  if (other) {
    throw shopError('VARIANT_OPTIONS_TAKEN', `Variant "${other.sku}" of the product already has the same options.`);
  }
}

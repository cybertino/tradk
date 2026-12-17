import { and, eq, ne, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { addOptionValues, findOptionValues } from '../internal/optionValues.js';
import { ProductVariants, VariantFacetValues } from '../tables/index.js';
import { optionsKeyOf } from '../utils/optionsKey.js';
import type { NewProductVariant } from './createProductVariant.js';

export type ProductVariantChanges = Partial<
  Omit<NewProductVariant, 'productId'>
> & { id: string };

/** Changes the given fields, and leaves the others. `optionValueIds` replaces all its option values. */
export const updateProductVariant = defineAction(
  async ({ db }, params: ProductVariantChanges) => {
    const { id, optionValueIds, ...changes } = params;

    if (optionValueIds) {
      await changeOptionValues(db, id, optionValueIds);
    }

    const [updated] = await db
      .update(ProductVariants)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, ProductVariants, id);
  },
);

async function changeOptionValues(
  db: DbContext,
  id: string,
  optionValueIds: string[],
): Promise<void> {
  const row = await db
    .query(ProductVariants)
    .where((t) => eq(t.id, id))
    .first();

  const { productId } = found(row, ProductVariants, id);
  const values = await findOptionValues({ productId, ids: optionValueIds });
  const optionsKey = optionsKeyOf(values);

  await checkOptionsAreFree(db, { id, productId, optionsKey });

  await db
    .update(ProductVariants)
    .set({ optionsKey })
    .where((t) => eq(t.id, id));

  await db.delete(VariantFacetValues).where((t) => eq(t.variantId, id));
  await addOptionValues({ variantId: id, values });
}

/** Only for a clear message: the unique constraint is what prevents it. */
async function checkOptionsAreFree(
  db: DbContext,
  {
    id,
    productId,
    optionsKey,
  }: { id: string; productId: string; optionsKey: string },
): Promise<void> {
  const other = await db
    .query(ProductVariants)
    .where((t) =>
      and(
        eq(t.productId, productId),
        eq(t.optionsKey, optionsKey),
        ne(t.id, id),
      ),
    )
    .first();

  if (other) {
    throw shopError(
      'VARIANT_OPTIONS_TAKEN',
      `Variant "${other.sku}" of the product already has the same options.`,
    );
  }
}

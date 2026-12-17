import { and, eq, ne } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { shopError } from '../../../shared/shopError.js';
import { ProductVariants } from '../tables/index.js';

/** Deletes a variant, but not a product's last one. To only hide it, set `active` to `false`. */
export const deleteProductVariant = defineAction(async ({ db }, id: string) => {
  const row = await db
    .query(ProductVariants)
    .where((t) => eq(t.id, id))
    .first();

  const { productId, sku } = found(row, 'Product variant', id);

  const other = await db
    .query(ProductVariants)
    .where((t) => and(eq(t.productId, productId), ne(t.id, id)))
    .first();

  if (!other) {
    throw shopError(
      'LAST_VARIANT',
      `Variant "${sku}" is its product's only one, so it can't be deleted. Delete the product instead.`,
    );
  }

  await db.delete(ProductVariants).where((t) => eq(t.id, id));

  return { id };
});

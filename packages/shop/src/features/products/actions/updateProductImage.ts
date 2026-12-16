import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { checkImageVariant } from '../checkImageVariant.js';
import { ProductImages } from '../tables/index.js';
import type { NewProductImage } from './createProductImage.js';

export type ProductImageChanges = Partial<Omit<NewProductImage, 'productId'>> & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateProductImage = defineAction(async ({ db }, { id, ...changes }: ProductImageChanges) => {
  const [updated] = await db
    .update(ProductImages)
    .set(changes)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ productId: t.productId }));

  const { productId } = found(updated, 'Product image', id);

  if (changes.variantId) {
    await checkImageVariant(db, productId, changes.variantId);
  }

  return { id };
});

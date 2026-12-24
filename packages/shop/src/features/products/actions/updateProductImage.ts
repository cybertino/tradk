import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { checkImageVariant } from '../internal/checkImageVariant.js';
import { ProductImages } from '../tables/index.js';
import type { NewProductImage } from './createProductImage.js';

export type ProductImageChanges = Partial<
  Omit<NewProductImage, 'productId' | 'assetId'>
> & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateProductImage = defineAction(
  async ({ db }, { id, ...changes }: ProductImageChanges) => {
    const [updated] = await db
      .update(ProductImages)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ productId: t.productId }));

    const { productId } = found(updated, ProductImages, id);

    if (changes.variantId) {
      await checkImageVariant({ productId, variantId: changes.variantId });
    }

    return { id };
  },
);

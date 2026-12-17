import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { notFound } from '../../../shared/utils/found.js';
import { ProductVariants } from '../tables/index.js';

/** An image can only show a variant of its own product. */
export const checkImageVariant = defineAction(
  async (
    { db },
    { productId, variantId }: { productId: string; variantId: string },
  ) => {
    const variant = await db
      .query(ProductVariants)
      .where((t) => and(eq(t.id, variantId), eq(t.productId, productId)))
      .first();

    if (!variant) {
      throw notFound(ProductVariants, variantId);
    }
  },
);

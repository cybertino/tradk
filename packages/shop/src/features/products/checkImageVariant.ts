import { and, eq, type DbContext } from '@tradk/db';

import { shopError } from '../../shared/shopError.js';
import { ProductVariants } from './tables/index.js';

/** An image can only show a variant of its own product. */
export async function checkImageVariant(db: DbContext, productId: string, variantId: string): Promise<void> {
  const variant = await db
    .query(ProductVariants)
    .where((t) => and(eq(t.id, variantId), eq(t.productId, productId)))
    .first();

  if (!variant) {
    throw shopError('NOT_FOUND', `Product "${productId}" has no variant "${variantId}".`, {
      entity: 'Product variant',
      id: variantId,
    });
  }
}

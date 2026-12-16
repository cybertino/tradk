import { eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { checkImageVariant } from '../checkImageVariant.js';
import { ProductImages } from '../tables/index.js';

export interface NewProductImage {
  productId: string;
  /** The variant it shows, if it isn't for the whole product. */
  variantId?: string | null;
  /** Where the app stores the file: the shop only keeps its address. */
  url: string;
  alt?: string | null;
  /** Last in the product if left out. */
  sortOrder?: number;
}

export const createProductImage = defineAction(async ({ db }, params: NewProductImage) => {
  if (params.variantId) {
    await checkImageVariant(db, params.productId, params.variantId);
  }

  const sortOrder = params.sortOrder ?? (await nextSortOrder(db, params.productId));

  const [image] = await db
    .insert(ProductImages)
    .values({ ...params, sortOrder })
    .returning((t) => ({ id: t.id }));

  return image!;
});

async function nextSortOrder(db: DbContext, productId: string): Promise<number> {
  const last = await db
    .query(ProductImages)
    .where((image) => eq(image.productId, productId))
    .orderBy((image) => image.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

import { columnsOf, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { checkImageVariant } from '../internal/checkImageVariant.js';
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

export const createProductImage = defineAction(
  async ({ db }, params: NewProductImage) => {
    if (params.variantId) {
      await checkImageVariant({
        productId: params.productId,
        variantId: params.variantId,
      });
    }

    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: ProductImages,
        where: eq(columnsOf(ProductImages).productId, params.productId),
      }));

    const [image] = await db
      .insert(ProductImages)
      .values({ ...params, sortOrder })
      .returning((t) => ({ id: t.id }));

    return image!;
  },
);

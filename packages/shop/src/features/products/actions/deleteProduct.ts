import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { releaseAssets } from '../../assets/actions/index.js';
import { ProductImages, Products } from '../tables/index.js';

/** Deletes a product with its variants and images. To only hide it, set `active` to `false`. */
export const deleteProduct = defineAction(async ({ db }, id: string) => {
  const images = await db
    .query(ProductImages)
    .where((t) => eq(t.productId, id))
    .select((t) => ({ assetId: t.assetId }));

  const [deleted] = await db
    .delete(Products)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  const product = found(deleted, Products, id);

  await releaseAssets(images.map(({ assetId }) => assetId));

  return product;
});

import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { releaseAssets } from '../../assets/actions/index.js';
import { ProductImages } from '../tables/index.js';

/** Removes an image from its product. The file is deleted if nothing else has it. */
export const deleteProductImage = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(ProductImages)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id, assetId: t.assetId }));

  const { assetId } = found(deleted, ProductImages, id);

  await releaseAssets([assetId]);

  return { id };
});

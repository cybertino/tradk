import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductImages } from '../tables/index.js';

/** Removes an image from its product. Returns its `url`, so the app can delete the file. */
export const deleteProductImage = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(ProductImages)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id, url: t.url }));

  return found(deleted, ProductImages, id);
});

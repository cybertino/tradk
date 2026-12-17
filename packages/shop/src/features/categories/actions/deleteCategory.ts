import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { Categories } from '../tables/index.js';

/** Deletes a category without children. Its products stay, in their other categories. */
export const deleteCategory = defineAction(async ({ db }, id: string) => {
  const child = await db
    .query(Categories)
    .where((t) => eq(t.parentId, id))
    .first();

  if (child) {
    throw shopError(
      'CATEGORY_NOT_EMPTY',
      `Category "${id}" has other categories in it, so it can't be deleted.`,
    );
  }

  const [deleted] = await db
    .delete(Categories)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, Categories, id);
});

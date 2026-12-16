import { lt } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { Carts } from '../tables/index.js';

/** Deletes the carts that weren't changed since `unusedSince`. For the app to run regularly. */
export const deleteAbandonedCarts = defineAction(async ({ db }, { unusedSince }: { unusedSince: Date }) => {
  const deleted = await db
    .delete(Carts)
    .where((t) => lt(t.updatedAt, unusedSince))
    .returning((t) => ({ id: t.id }));

  return { count: deleted.length };
});

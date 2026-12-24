import { databaseTime, inArray } from '@tradk/db';
import { defineAction, enqueue } from '@tradk/framework';

import { deleteUnusedAssets } from '../jobs.js';
import { Assets } from '../tables/index.js';

/** Call it after removing what referred to these files: the worker deletes those that nothing else refers to. */
export const releaseAssets = defineAction(async ({ db }, ids: string[]) => {
  if (ids.length === 0) {
    return;
  }

  await db
    .update(Assets)
    .set({ checkUseAt: databaseTime() })
    .where((t) => inArray(t.id, ids));

  await enqueue(deleteUnusedAssets, {});
});

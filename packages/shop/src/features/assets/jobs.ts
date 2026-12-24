import { databaseTime, lte } from '@tradk/db';
import { defineJob } from '@tradk/framework';

import { deleteIfUnused } from './internal/deleteIfUnused.js';
import { Assets } from './tables/index.js';

/** How many are looked up at once. */
const BATCH = 100;

/** Deletes the files whose time has come, and that nothing refers to. */
export const deleteUnusedAssets = defineJob(async ({ db }, _payload: {}) => {
  let found: { id: string }[];

  do {
    found = await db
      .query(Assets)
      .where((t) => lte(t.checkUseAt, databaseTime()))
      .orderBy((t) => t.checkUseAt)
      .limit(BATCH)
      .select((t) => ({ id: t.id }));

    for (const { id } of found) {
      await deleteIfUnused(id);
    }
  } while (found.length === BATCH);
});

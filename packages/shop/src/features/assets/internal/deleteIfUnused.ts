import { and, ConstraintError, databaseTime, eq, lte } from '@tradk/db';
import { defineAction, emit } from '@tradk/framework';

import { assetDeleted } from '../events.js';
import { Assets } from '../tables/index.js';

/**
 * Whether something refers to it is up to the database's foreign keys, so it
 * works for the tables of plugins and the app too.
 */
export const deleteIfUnused = defineAction(async ({ db }, id: string) => {
  // Locks it: if it's released again meanwhile, that's looked at later
  const [asset] = await db
    .update(Assets)
    .set({ checkUseAt: null })
    .where((t) => and(eq(t.id, id), lte(t.checkUseAt, databaseTime())))
    .returning((t) => ({ id: t.id, storage: t.storage, key: t.key }));

  if (!asset) {
    return;
  }

  try {
    await db.savepoint(async (inner) =>
      inner.delete(Assets).where((t) => eq(t.id, id)),
    );
  } catch (error) {
    if (error instanceof ConstraintError && error.kind === 'in_use') {
      return;
    }

    throw error;
  }

  await emit(assetDeleted, asset);
});

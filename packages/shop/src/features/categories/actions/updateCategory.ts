import { eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { Categories } from '../tables/index.js';
import type { NewCategory } from './createCategory.js';

export type CategoryChanges = Partial<NewCategory> & { id: string };

/** Changes the given fields, and leaves the others. `parentId` moves it with everything in it. */
export const updateCategory = defineAction(
  async ({ db }, { id, ...changes }: CategoryChanges) => {
    if (changes.parentId) {
      await checkParent(db, id, changes.parentId);
    }

    const [updated] = await db
      .update(Categories)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, Categories, id);
  },
);

/**
 * Goes up from the new parent: the category can't end up inside itself. Locks
 * the tree, as moves at the same time could put two categories into each other.
 */
async function checkParent(
  db: DbContext,
  id: string,
  parentId: string,
): Promise<void> {
  const categories = await db
    .query(Categories)
    .orderBy((t) => t.id)
    .forUpdate();

  const parents = new Map(
    categories.map((category) => [category.id, category.parentId]),
  );

  let current: string | null | undefined = parentId;

  while (current) {
    if (current === id) {
      throw shopError(
        'CATEGORY_IN_ITSELF',
        `Category "${id}" can't be moved into itself.`,
      );
    }

    const next: string | null | undefined = parents.get(current);

    // So it ends even if the app has made a loop itself
    parents.delete(current);
    current = next;
  }
}

import { eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { shopError } from '../../../shared/shopError.js';
import { Categories } from '../tables/index.js';
import type { NewCategory } from './createCategory.js';

export type CategoryChanges = Partial<NewCategory> & { id: string };

/** Changes the given fields, and leaves the others. `parentId` moves it with everything in it. */
export const updateCategory = defineAction(async ({ db }, { id, ...changes }: CategoryChanges) => {
  if (changes.parentId) {
    await checkParent(db, id, changes.parentId);
  }

  const [updated] = await db
    .update(Categories)
    .set(changes)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(updated, 'Category', id);
});

/** Goes up from the new parent: the category can't end up inside itself. */
async function checkParent(db: DbContext, id: string, parentId: string): Promise<void> {
  let current: string | null = parentId;

  while (current !== null) {
    if (current === id) {
      throw shopError('CATEGORY_IN_ITSELF', `Category "${id}" can't be moved into itself.`);
    }

    current = await parentOf(db, current);
  }
}

async function parentOf(db: DbContext, id: string): Promise<string | null> {
  const category = await db
    .query(Categories)
    .where((t) => eq(t.id, id))
    .first();

  return found(category, 'Category', id).parentId;
}

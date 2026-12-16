import type { DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { childrenOf } from '../childrenOf.js';
import { Categories } from '../tables/index.js';

export interface NewCategory {
  /** A root category if left out. */
  parentId?: string | null;
  name: string;
  /** Its address in the shop, e.g. `shoes`. */
  slug: string;
  description?: string | null;
  active?: boolean;
  /** Last in its parent if left out. */
  sortOrder?: number;
}

export const createCategory = defineAction(async ({ db }, params: NewCategory) => {
  const sortOrder = params.sortOrder ?? (await nextSortOrder(db, params.parentId ?? null));

  const [category] = await db
    .insert(Categories)
    .values({ ...params, sortOrder })
    .returning((t) => ({ id: t.id }));

  return category!;
});

async function nextSortOrder(db: DbContext, parentId: string | null): Promise<number> {
  const last = await db
    .query(Categories)
    .where(childrenOf(parentId))
    .orderBy((category) => category.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

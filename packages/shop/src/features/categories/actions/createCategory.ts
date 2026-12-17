import { columnsOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { nextSortOrder } from '../../../shared/internal/nextSortOrder.js';
import { Categories } from '../tables/index.js';
import { childrenOf } from '../utils/childrenOf.js';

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

export const createCategory = defineAction(
  async ({ db }, params: NewCategory) => {
    const sortOrder =
      params.sortOrder ??
      (await nextSortOrder({
        table: Categories,
        where: childrenOf(params.parentId ?? null)(columnsOf(Categories)),
      }));

    const [category] = await db
      .insert(Categories)
      .values({ ...params, sortOrder })
      .returning((t) => ({ id: t.id }));

    return category!;
  },
);

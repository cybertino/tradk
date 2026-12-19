import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { renumbered } from '../../../shared/utils/sortOrder.js';
import { OptionValues } from '../tables/index.js';

/** Puts an option's values in the order of `ids`, which has all of them. */
export const reorderOptionValues = defineAction(
  async ({ db }, params: { optionId: string; ids: string[] }) => {
    const current = await db
      .query(OptionValues)
      .where((t) => eq(t.optionId, params.optionId))
      .orderBy((t) => t.id)
      .forUpdate();

    for (const { id, sortOrder } of renumbered(
      current.map((row) => row.id),
      params.ids,
    )) {
      await db
        .update(OptionValues)
        .set({ sortOrder })
        .where((t) => eq(t.id, id));
    }
  },
);

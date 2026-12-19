import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { OptionValues } from '../tables/index.js';

/** Deletes a value. Refused with `IN_USE` while a variant has it. */
export const deleteOptionValue = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(OptionValues)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, OptionValues, id);
});

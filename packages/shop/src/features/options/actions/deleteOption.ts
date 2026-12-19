import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Options } from '../tables/index.js';

/** Deletes an option with its values. Refused with `IN_USE` while a product has it. */
export const deleteOption = defineAction(async ({ db }, id: string) => {
  const [deleted] = await db
    .delete(Options)
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(deleted, Options, id);
});

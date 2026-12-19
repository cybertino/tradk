import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { OptionValues } from '../tables/index.js';
import type { NewOptionValue } from './createOptionValue.js';

export type OptionValueChanges = Partial<Omit<NewOptionValue, 'optionId'>> & {
  id: string;
};

/** Changes the given fields, and leaves the others. */
export const updateOptionValue = defineAction(
  async ({ db }, { id, ...changes }: OptionValueChanges) => {
    const [updated] = await db
      .update(OptionValues)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, OptionValues, id);
  },
);

import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { checkOptionCode } from '../internal/checkOptionCode.js';
import { Options } from '../tables/index.js';
import type { NewOption } from './createOption.js';

export type OptionChanges = Partial<Omit<NewOption, 'values'>> & {
  id: string;
};

/**
 * Changes the given fields, and leaves the others. A shared one changes for all products.
 * Refused with `ALREADY_EXISTS` if one of them has another option with the new code.
 */
export const updateOption = defineAction(
  async ({ db }, { id, ...changes }: OptionChanges) => {
    const [updated] = await db
      .update(Options)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    const option = found(updated, Options, id);

    if (changes.code !== undefined) {
      await checkOptionCode({ id, code: changes.code });
    }

    return option;
  },
);

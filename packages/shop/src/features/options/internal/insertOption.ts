import type { DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { SORT_ORDER_STEP } from '../../../shared/utils/sortOrder.js';
import { Options, OptionValues } from '../tables/index.js';

export interface OptionInput {
  code: string;
  name: string;
  /** In the order to show them. */
  values?: OptionValueInput[];
}

export interface OptionValueInput {
  /** Unique in the option. */
  code: string;
  name: string;
}

interface InsertedOption extends OptionInput {
  /** The only product that has it. Shared without it. */
  productId?: string;
  sortOrder?: number;
}

/** Stores an option with its values, which are returned as given, with their ids. */
export const insertOption = defineAction(
  async ({ db }, { values = [], ...columns }: InsertedOption) => {
    const [option] = await db
      .insert(Options)
      .values(columns)
      .returning((t) => ({ id: t.id, code: t.code }));

    return {
      ...option!,
      values: await insertValues(db, option!.id, values),
    };
  },
);

async function insertValues(
  db: DbContext,
  optionId: string,
  values: OptionValueInput[],
): Promise<{ id: string; code: string }[]> {
  if (values.length === 0) {
    return [];
  }

  return db
    .insert(OptionValues)
    .values(
      values.map(({ code, name }, i) => ({
        optionId,
        code,
        name,
        sortOrder: (i + 1) * SORT_ORDER_STEP,
      })),
    )
    .returning((t) => ({ id: t.id, code: t.code }));
}

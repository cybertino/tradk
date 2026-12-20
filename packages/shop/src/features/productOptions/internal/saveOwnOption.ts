import { and, eq, inArray, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { SORT_ORDER_STEP } from '../../../shared/utils/sortOrder.js';
import { ProductOptions, ProductOptionValues } from '../tables/index.js';
import type { ProductOptionValueInput } from './insertProductOption.js';

/** An option that the product has already, and only it has. Its code stays, as do those of its values. */
export interface OwnOptionInput {
  id: string;
  name: string;
  /** All that it will have, in the order to show them. Those without an id are new. */
  values: (ProductOptionValueInput & { id?: string })[];
}

/** Changes a product's own option and its values. No variant can have a value that's left out. */
export const saveOwnOption = defineAction(
  async (
    { db },
    { id, productId, name, values }: OwnOptionInput & { productId: string },
  ) => {
    const [updated] = await db
      .update(ProductOptions)
      .set({ name })
      .where((t) => and(eq(t.id, id), eq(t.productId, productId)))
      .returning((t) => ({ id: t.id, code: t.code }));

    const option = found(updated, ProductOptions, id);

    await deleteOthers(
      db,
      id,
      values.flatMap((value) => value.id ?? []),
    );

    for (const [i, value] of values.entries()) {
      await saveValue(db, id, {
        ...value,
        sortOrder: (i + 1) * SORT_ORDER_STEP,
      });
    }

    return {
      ...option,
      values: await db
        .query(ProductOptionValues)
        .where((t) => eq(t.optionId, id)),
    };
  },
);

/** Deletes the option's values that aren't kept. Each one that's kept has to be there. */
async function deleteOthers(
  db: DbContext,
  optionId: string,
  kept: string[],
): Promise<void> {
  const current = await db
    .query(ProductOptionValues)
    .where((t) => eq(t.optionId, optionId))
    .orderBy((t) => t.id)
    .forUpdate();

  const ids = current.map(({ id }) => id);

  if (kept.some((id) => !ids.includes(id))) {
    throw shopError(
      'LIST_CHANGED',
      "The option doesn't have all the values that it should keep.",
    );
  }

  await db.delete(ProductOptionValues).where((t) =>
    inArray(
      t.id,
      ids.filter((id) => !kept.includes(id)),
    ),
  );
}

async function saveValue(
  db: DbContext,
  optionId: string,
  {
    id,
    code,
    name,
    sortOrder,
  }: OwnOptionInput['values'][number] & { sortOrder: number },
): Promise<void> {
  if (id === undefined) {
    await db
      .insert(ProductOptionValues)
      .values({ optionId, code, name, sortOrder });
  } else {
    await db
      .update(ProductOptionValues)
      .set({ name, sortOrder })
      .where((t) => eq(t.id, id));
  }
}

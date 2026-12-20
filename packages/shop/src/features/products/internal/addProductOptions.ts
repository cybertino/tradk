import { and, inArray, isNull, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { notFound } from '../../../shared/utils/found.js';
import { SORT_ORDER_STEP } from '../../../shared/utils/sortOrder.js';
import {
  insertProductOption,
  type ProductOptionInput,
} from '../../productOptions/internal/insertProductOption.js';
import {
  saveOwnOption,
  type OwnOptionInput,
} from '../../productOptions/internal/saveOwnOption.js';
import { ProductOptions } from '../../productOptions/tables/index.js';
import { optionCodeTaken } from '../../productOptions/utils/optionCodeTaken.js';
import { ProductOptionLinks } from '../tables/index.js';

/** A shared option, or a new one that only this product has. */
export type ProductOptionChoice = { optionId: string } | ProductOptionInput;

/** An option of a product, to find its values by their codes. */
export interface ProductOption {
  id: string;
  code: string;
  values: { id: string; code: string }[];
}

/** Gives a product without options these, in this order. Creates its own ones, or changes them if they're there. */
export const addProductOptions = defineAction(
  async (
    { db },
    {
      productId,
      options,
    }: {
      productId: string;
      options: (ProductOptionChoice | OwnOptionInput)[];
    },
  ): Promise<ProductOption[]> => {
    if (options.length === 0) {
      return [];
    }

    const shared = await findSharedOptions(db, options);
    const added: ProductOption[] = [];

    for (const option of options) {
      if ('optionId' in option) {
        added.push(shared.get(option.optionId)!);
      } else if ('id' in option) {
        added.push(await saveOwnOption({ ...option, productId }));
      } else {
        added.push(await insertProductOption({ ...option, productId }));
      }
    }

    checkCodesDiffer(added);

    await db.insert(ProductOptionLinks).values(
      added.map(({ id }, i) => ({
        productId,
        optionId: id,
        sortOrder: (i + 1) * SORT_ORDER_STEP,
      })),
    );

    return added;
  },
);

/**
 * By id. Another product's own option isn't found, as if it didn't exist.
 * Their codes stay as they are until the action ends (`updateProductOption()` waits).
 */
async function findSharedOptions(
  db: DbContext,
  options: (ProductOptionChoice | OwnOptionInput)[],
): Promise<Map<string, ProductOption>> {
  const ids = options.flatMap((option) =>
    'optionId' in option ? [option.optionId] : [],
  );

  const rows = await db
    .query(ProductOptions)
    .where((t) => and(inArray(t.id, ids), isNull(t.productId)))
    .orderBy((t) => t.id)
    .forUpdate()
    .with({ values: true });

  const shared = new Map(rows.map((row) => [row.id, row]));
  const missing = ids.find((id) => !shared.has(id));

  if (missing !== undefined) {
    throw notFound(ProductOptions, missing);
  }

  return shared;
}

function checkCodesDiffer(options: ProductOption[]): void {
  const codes = options.map(({ code }) => code);
  const repeated = codes.find((code, i) => codes.indexOf(code) !== i);

  if (repeated !== undefined) {
    throw optionCodeTaken(repeated);
  }
}

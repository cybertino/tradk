import { and, inArray, isNull, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { notFound } from '../../../shared/utils/found.js';
import { shopError } from '../../../shared/utils/shopError.js';
import { SORT_ORDER_STEP } from '../../../shared/utils/sortOrder.js';
import {
  insertOption,
  type OptionInput,
} from '../../options/internal/insertOption.js';
import { Options } from '../../options/tables/index.js';
import { ProductOptions } from '../tables/index.js';

/** A shared option, or a new one that only this product has. */
export type NewProductOption = { optionId: string } | OptionInput;

/** An option of a product, to find its values by their codes. */
export interface ProductOption {
  id: string;
  code: string;
  values: { id: string; code: string }[];
}

/** Gives a new product its options, in this order. Creates its own ones. */
export const addProductOptions = defineAction(
  async (
    { db },
    { productId, options }: { productId: string; options: NewProductOption[] },
  ): Promise<ProductOption[]> => {
    if (options.length === 0) {
      return [];
    }

    const shared = await findSharedOptions(db, options);
    const added: ProductOption[] = [];

    for (const option of options) {
      added.push(
        'optionId' in option
          ? shared.get(option.optionId)!
          : await insertOption({ ...option, productId }),
      );
    }

    checkCodesDiffer(added);

    await db.insert(ProductOptions).values(
      added.map(({ id }, i) => ({
        productId,
        optionId: id,
        sortOrder: (i + 1) * SORT_ORDER_STEP,
      })),
    );

    return added;
  },
);

/** By id. Another product's own option isn't found, as if it didn't exist. */
async function findSharedOptions(
  db: DbContext,
  options: NewProductOption[],
): Promise<Map<string, ProductOption>> {
  const ids = options.flatMap((option) =>
    'optionId' in option ? [option.optionId] : [],
  );

  const rows = await db
    .query(Options)
    .where((t) => and(inArray(t.id, ids), isNull(t.productId)))
    .with({ values: true });

  const shared = new Map(rows.map((row) => [row.id, row]));
  const missing = ids.find((id) => !shared.has(id));

  if (missing !== undefined) {
    throw notFound(Options, missing);
  }

  return shared;
}

/** The database only knows this of the product's own ones, not of a shared one next to them. */
function checkCodesDiffer(options: ProductOption[]): void {
  const codes = options.map(({ code }) => code);
  const repeated = codes.find((code, i) => codes.indexOf(code) !== i);

  if (repeated !== undefined) {
    throw shopError(
      'ALREADY_EXISTS',
      `A product can't have two options with the code "${repeated}".`,
      { entity: Options.tableName, fields: ['productId', 'code'] },
    );
  }
}

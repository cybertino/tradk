import { columnsOf, eq, type DbContext } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/shopError.js';
import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { addOptionValues, findOptionValues, optionsKeyOf } from '../optionValues.js';
import { ProductVariants } from '../tables/index.js';

export interface NewProductVariant {
  productId: string;
  sku: string;
  name?: string | null;
  /** In the currency's smallest unit, e.g. cents. */
  price: number;
  compareAtPrice?: number | null;
  /** `null`, or left out: not tracked. */
  stock?: number | null;
  active?: boolean;
  unavailable?: boolean;
  /** Last in the product if left out. */
  sortOrder?: number;
  /** A value (the id in `FacetValues`) for each of the product's options. */
  optionValueIds?: string[];
}

/** Adds a variant to a product. Its options have to differ from the other variants'. */
export const createProductVariant = defineAction(async ({ db }, params: NewProductVariant) => {
  const { optionValueIds = [], ...columns } = params;
  const { productId, sku } = params;

  const values = await findOptionValues(db, productId, optionValueIds);
  const sortOrder = params.sortOrder ?? (await nextSortOrder(db, productId));
  const unique = columnsOf(ProductVariants);

  const [variant] = await db
    .insert(ProductVariants)
    .values({ ...columns, sortOrder, optionsKey: optionsKeyOf(values) })
    .onConflictDoNothing({ target: [unique.productId, unique.optionsKey] })
    .returning((t) => ({ id: t.id }));

  if (!variant) {
    throw shopError(
      'VARIANT_OPTIONS_TAKEN',
      `Can't create variant "${sku}": the product already has one with the same options.`,
    );
  }

  await addOptionValues(db, variant.id, values);

  return variant;
});

async function nextSortOrder(db: DbContext, productId: string): Promise<number> {
  const last = await db
    .query(ProductVariants)
    .where((variant) => eq(variant.productId, productId))
    .orderBy((variant) => variant.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

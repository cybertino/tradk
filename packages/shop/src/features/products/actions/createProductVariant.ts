import { columnsOf, eq, inArray, type DbContext, type RowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../../../shared/sortOrder.js';
import { FacetValues } from '../../facets/tables/index.js';
import { ProductOptions, ProductVariants, VariantFacetValues } from '../tables/index.js';

type FacetValue = RowOf<typeof FacetValues>;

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
    throw new Error(`Can't create variant "${sku}": the product already has one with the same options.`);
  }

  if (values.length > 0) {
    await db
      .insert(VariantFacetValues)
      .values(values.map((value) => ({ variantId: variant.id, facetValueId: value.id })));
  }

  return variant;
});

/** The option values, after checking that there's exactly one for each of the product's options. */
async function findOptionValues(db: DbContext, productId: string, ids: string[]): Promise<FacetValue[]> {
  const options = await db.query(ProductOptions).where((option) => eq(option.productId, productId));
  const values = await db.query(FacetValues).where((value) => inArray(value.id, ids));

  const complete = options.every((option) => values.some((value) => value.facetId === option.facetId));

  if (!complete || ids.length !== options.length || values.length !== options.length) {
    throw new Error("A variant needs exactly one value for each of its product's options.");
  }

  return values;
}

function optionsKeyOf(values: FacetValue[]): string {
  return values
    .map((value) => value.id)
    .sort()
    .join(',');
}

async function nextSortOrder(db: DbContext, productId: string): Promise<number> {
  const last = await db
    .query(ProductVariants)
    .where((variant) => eq(variant.productId, productId))
    .orderBy((variant) => variant.sortOrder, 'desc')
    .first();

  return sortOrderAfter(last);
}

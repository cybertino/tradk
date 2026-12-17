import { eq, inArray, type RowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/utils/shopError.js';
import { FacetValues } from '../../facets/tables/index.js';
import { ProductOptions, VariantFacetValues } from '../tables/index.js';

type FacetValue = RowOf<typeof FacetValues>;

/** The option values, after checking that there's exactly one for each of the product's options. */
export const findOptionValues = defineAction(
  async ({ db }, { productId, ids }: { productId: string; ids: string[] }) => {
    const options = await db
      .query(ProductOptions)
      .where((option) => eq(option.productId, productId));
    const values = await db
      .query(FacetValues)
      .where((value) => inArray(value.id, ids));

    const complete = options.every((option) =>
      values.some((value) => value.facetId === option.facetId),
    );

    if (
      !complete ||
      ids.length !== options.length ||
      values.length !== options.length
    ) {
      throw shopError(
        'VARIANT_OPTIONS_INVALID',
        "A variant needs exactly one value for each of its product's options.",
      );
    }

    return values;
  },
);

/** Stores a variant's option values, which has none yet. */
export const addOptionValues = defineAction(
  async (
    { db },
    { variantId, values }: { variantId: string; values: FacetValue[] },
  ) => {
    if (values.length === 0) {
      return;
    }

    await db
      .insert(VariantFacetValues)
      .values(values.map((value) => ({ variantId, facetValueId: value.id })));
  },
);

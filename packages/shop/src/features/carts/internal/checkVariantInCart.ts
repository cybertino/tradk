import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { ProductVariants } from '../../products/tables/index.js';
import { quantitiesKeptForOthers } from '../../quotes/internal/activeQuotes.js';
import { CartItems } from '../tables/index.js';
import {
  checkProblem,
  problemOf,
  totalQuantity,
} from '../utils/cartProblems.js';

/** Throws if the cart can't have as many of the variant as it has now. */
export const checkVariantInCart = defineAction(
  async (
    { db },
    { cartId, variantId }: { cartId: string; variantId: string },
  ) => {
    const row = await db
      .query(ProductVariants)
      .where((t) => eq(t.id, variantId))
      .with({ product: true })
      .first();

    const items = await db
      .query(CartItems)
      .where((t) => and(eq(t.cartId, cartId), eq(t.variantId, variantId)));

    const variant = found(row, ProductVariants, variantId);
    const kept = await quantitiesKeptForOthers({
      cartId,
      variantIds: [variantId],
    });

    checkProblem(
      problemOf(variant, totalQuantity(items), kept.get(variantId)),
      { variantId, sku: variant.sku },
    );
  },
);

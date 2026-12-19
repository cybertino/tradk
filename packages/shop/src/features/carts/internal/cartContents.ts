import { eq, type RowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import type { ProductOptionValues } from '../../productOptions/tables/index.js';
import type {
  ProductOptionLinks,
  ProductVariants,
} from '../../products/tables/index.js';
import { quantitiesKeptForOthers } from '../../quotes/internal/activeQuotes.js';
import { Carts } from '../tables/index.js';
import { problemOf, totalQuantity } from '../utils/cartProblems.js';

type Variant = RowOf<typeof ProductVariants> & {
  optionValues: RowOf<typeof ProductOptionValues>[];
  product: { options: RowOf<typeof ProductOptionLinks>[] };
};

/** A cart with the current prices of its items, and what keeps them from being ordered. */
export const cartContents = defineAction(async ({ db }, id: string) => {
  const row = await db
    .query(Carts)
    .where((t) => eq(t.id, id))
    .with({
      items: {
        with: {
          variant: {
            with: { optionValues: true, product: { with: { options: true } } },
          },
        },
      },
    })
    .first();

  const cart = found(row, Carts, id);
  const kept = await quantitiesKeptForOthers({
    cartId: id,
    variantIds: cart.items.map((item) => item.variantId),
  });

  const items = cart.items.map(({ variant, ...item }) => {
    const sameVariant = cart.items.filter(
      (other) => other.variantId === item.variantId,
    );

    return {
      id: item.id,
      productId: variant.productId,
      variantId: variant.id,
      sku: variant.sku,
      productName: variant.product.name,
      variantName: variantName(variant),
      quantity: item.quantity,
      price: variant.price,
      total: variant.price * item.quantity,
      // Once ordered, its own items are among the reserved ones
      problem: cart.checkedOutAt
        ? null
        : problemOf(variant, totalQuantity(sameVariant), kept.get(variant.id)),
    };
  });

  return {
    id: cart.id,
    customerId: cart.customerId,
    checkedOutAt: cart.checkedOutAt,
    items,
    total: items.reduce((sum, item) => sum + item.total, 0),
  };
});

/** Its own name, or else its options in the product's order, e.g. "Red, M". */
function variantName(variant: Variant): string | null {
  if (variant.name !== null) {
    return variant.name;
  }

  const values = variant.product.options.map(
    (option) =>
      variant.optionValues.find((value) => value.optionId === option.optionId)
        ?.name,
  );

  return values.filter((value) => value !== undefined).join(', ') || null;
}

import type { RowOf } from '@tradk/db';

import { shopError } from '../../../shared/utils/shopError.js';
import type { Products, ProductVariants } from '../../products/tables/index.js';

/** Why an item can't be ordered: it isn't sold (now), or there are fewer than the cart has. */
export type CartItemProblem = 'unavailable' | 'not_enough_stock';

type Variant = RowOf<typeof ProductVariants> & {
  product: RowOf<typeof Products>;
};

/**
 * `quantity` is of all the cart's items of the variant, and `kept` how many are
 * kept for others who are paying.
 */
export function problemOf(
  variant: Variant,
  quantity: number,
  kept = 0,
): CartItemProblem | null {
  if (!variant.active || variant.unavailable || !variant.product.active) {
    return 'unavailable';
  }

  if (
    variant.stock !== null &&
    quantity > variant.stock - variant.reserved - kept
  ) {
    return 'not_enough_stock';
  }

  return null;
}

/** Throws if there's a problem with the variant. */
export function checkProblem(
  problem: CartItemProblem | null,
  { variantId, sku }: { variantId: string; sku: string },
): void {
  if (problem === 'unavailable') {
    throw shopError(
      'VARIANT_UNAVAILABLE',
      `Variant "${sku}" isn't available.`,
      { variantId, sku },
    );
  }

  if (problem === 'not_enough_stock') {
    throw shopError(
      'NOT_ENOUGH_STOCK',
      `There aren't enough of variant "${sku}" in stock.`,
      { variantId, sku },
    );
  }
}

export function totalQuantity(items: { quantity: number }[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

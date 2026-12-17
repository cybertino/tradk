import { and, eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { shopError } from '../../shared/shopError.js';
import { ProductVariants, type Products } from '../products/tables/index.js';
import { quantitiesKeptForOthers } from '../quotes/activeQuotes.js';
import { CartItems } from './tables/index.js';

/** Why an item can't be ordered: it isn't sold (now), or there are fewer than the cart has. */
export type CartItemProblem = 'unavailable' | 'not_enough_stock';

type Variant = RowOf<typeof ProductVariants> & { product: RowOf<typeof Products> };

/**
 * `quantity` is of all the cart's items of the variant, and `kept` how many are
 * kept for others who are paying.
 */
export function problemOf(variant: Variant, quantity: number, kept = 0): CartItemProblem | null {
  if (!variant.active || variant.unavailable || !variant.product.active) {
    return 'unavailable';
  }

  if (variant.stock !== null && quantity > variant.stock - variant.reserved - kept) {
    return 'not_enough_stock';
  }

  return null;
}

/** Throws if the cart can't have as many of the variant as it has now. */
export async function checkVariantInCart(db: DbContext, cartId: string, variantId: string): Promise<void> {
  const row = await db
    .query(ProductVariants)
    .where((t) => eq(t.id, variantId))
    .with({ product: true })
    .first();

  const items = await db
    .query(CartItems)
    .where((t) => and(eq(t.cartId, cartId), eq(t.variantId, variantId)));

  const variant = found(row, 'Product variant', variantId);
  const kept = await quantitiesKeptForOthers(db, cartId, [variantId]);

  checkProblem(problemOf(variant, totalQuantity(items), kept.get(variantId)), { variantId, sku: variant.sku });
}

/** Throws if there's a problem with the variant. */
export function checkProblem(
  problem: CartItemProblem | null,
  { variantId, sku }: { variantId: string; sku: string },
): void {
  if (problem === 'unavailable') {
    throw shopError('VARIANT_UNAVAILABLE', `Variant "${sku}" isn't available.`, { variantId, sku });
  }

  if (problem === 'not_enough_stock') {
    throw shopError('NOT_ENOUGH_STOCK', `There aren't enough of variant "${sku}" in stock.`, { variantId, sku });
  }
}

export function totalQuantity(items: { quantity: number }[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

import { and, eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import { ProductVariants, type Products } from '../products/tables/index.js';
import { CartItems } from './tables/index.js';

/** Why an item can't be ordered: it isn't sold (now), or there are fewer than the cart has. */
export type CartItemProblem = 'unavailable' | 'not_enough_stock';

type Variant = RowOf<typeof ProductVariants> & { product: RowOf<typeof Products> };

/** `quantity` is of all the cart's items of the variant. */
export function problemOf(variant: Variant, quantity: number): CartItemProblem | null {
  if (!variant.active || variant.unavailable || !variant.product.active) {
    return 'unavailable';
  }

  if (variant.stock !== null && quantity > variant.stock - variant.reserved) {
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
  const problem = problemOf(variant, totalQuantity(items));

  if (problem === 'unavailable') {
    throw new Error(`Variant "${variant.sku}" isn't available.`);
  }

  if (problem === 'not_enough_stock') {
    throw new Error(`There aren't enough of variant "${variant.sku}" in stock.`);
  }
}

export function totalQuantity(items: { quantity: number }[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

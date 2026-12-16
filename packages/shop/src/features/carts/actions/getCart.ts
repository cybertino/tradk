import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { problemOf, totalQuantity } from '../cartProblems.js';
import { Carts } from '../tables/index.js';

/**
 * A cart with what it costs now, in the currency's smallest unit. Items with a
 * `problem` are in the total too: they have to be changed or removed to order.
 */
export const getCart = defineAction(async ({ db }, id: string) => {
  const row = await db
    .query(Carts)
    .where((t) => eq(t.id, id))
    .with({ items: { with: { variant: { with: { product: true } } } } })
    .first();

  const cart = found(row, 'Cart', id);

  const items = cart.items.map(({ variant, ...item }) => {
    const sameVariant = cart.items.filter((other) => other.variantId === item.variantId);

    return {
      id: item.id,
      productId: variant.productId,
      variantId: variant.id,
      sku: variant.sku,
      productName: variant.product.name,
      variantName: variant.name,
      quantity: item.quantity,
      price: variant.price,
      total: variant.price * item.quantity,
      problem: problemOf(variant, totalQuantity(sameVariant)),
    };
  });

  return {
    id: cart.id,
    customerId: cart.customerId,
    items,
    total: items.reduce((sum, item) => sum + item.total, 0),
  };
});

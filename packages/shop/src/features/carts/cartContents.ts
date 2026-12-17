import { eq, type DbContext, type RowOf } from '@tradk/db';

import { found } from '../../shared/found.js';
import type { FacetValues } from '../facets/tables/index.js';
import type { ProductOptions, ProductVariants } from '../products/tables/index.js';
import { quantitiesKeptForOthers } from '../quotes/activeQuotes.js';
import { problemOf, totalQuantity } from './cartProblems.js';
import { Carts } from './tables/index.js';

type Variant = RowOf<typeof ProductVariants> & {
  optionValues: RowOf<typeof FacetValues>[];
  product: { options: RowOf<typeof ProductOptions>[] };
};

/** A cart with the current prices of its items, and what keeps them from being ordered. */
export async function cartContents(db: DbContext, id: string) {
  const row = await db
    .query(Carts)
    .where((t) => eq(t.id, id))
    .with({ items: { with: { variant: { with: { optionValues: true, product: { with: { options: true } } } } } } })
    .first();

  const cart = found(row, 'Cart', id);
  const kept = await quantitiesKeptForOthers(db, id, cart.items.map((item) => item.variantId));

  const items = cart.items.map(({ variant, ...item }) => {
    const sameVariant = cart.items.filter((other) => other.variantId === item.variantId);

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
      problem: cart.checkedOutAt ? null : problemOf(variant, totalQuantity(sameVariant), kept.get(variant.id)),
    };
  });

  return {
    id: cart.id,
    customerId: cart.customerId,
    checkedOutAt: cart.checkedOutAt,
    items,
    total: items.reduce((sum, item) => sum + item.total, 0),
  };
}

/** Its own name, or else its options in the product's order, e.g. "Red, M". */
function variantName(variant: Variant): string | null {
  if (variant.name !== null) {
    return variant.name;
  }

  const values = variant.product.options.map(
    (option) => variant.optionValues.find((value) => value.facetId === option.facetId)?.name,
  );

  return values.filter((value) => value !== undefined).join(', ') || null;
}

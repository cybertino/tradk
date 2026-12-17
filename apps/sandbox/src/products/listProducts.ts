import { defineAction } from '@tradk/framework';

import { Products } from '../tables.js';

/** The app's own action: exactly the fields its product list shows. */
export const listProducts = defineAction(async ({ db }) => {
  const products = await db
    .query(Products)
    .orderBy((p) => p.name)
    .limit(50)
    .with({ variants: true });

  return products.map(({ id, name, active, variants }) => ({
    id,
    name,
    available: active,
    // This app's products have one variant each: it's what goes in a cart
    variantId: variants[0]?.id,
    price: variants[0]?.price,
  }));
});

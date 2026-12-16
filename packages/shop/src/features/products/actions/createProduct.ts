import type { NewRowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import { Products } from '../tables/products.table.js';

export type NewProduct = NewRowOf<typeof Products>;

export const createProduct = defineAction(async ({ db }, params: NewProduct) => {
  const [product] = await db
    .insert(Products)
    .values(params)
    .returning((t) => ({ id: t.id }));

  return product!;
});

import type { NewRowOf } from '@tradk/db';
import { defineFn } from '@tradk/module';
import { Products } from '../tables/products.table.js';

export type NewProduct = NewRowOf<typeof Products>;

export const createProduct = defineFn(async ({ db }, params: NewProduct) => {
  const [product] = await db
    .insert(Products)
    .values(params)
    .returning((t) => ({ id: t.id }));

  return product;
});

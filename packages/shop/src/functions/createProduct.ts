import type { NewRowOf } from '@tradk/db';
import { defineFn } from '@tradk/module';
import { Products } from '../tables/products.table.js';

export type NewProduct = NewRowOf<typeof Products>;

export const createProduct = defineFn(async ({ db }, params: NewProduct) => {
  await db.insert(Products).values(params);
});

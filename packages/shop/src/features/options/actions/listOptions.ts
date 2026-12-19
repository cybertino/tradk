import { isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { Options } from '../tables/index.js';

/** The shared ones, in their order, with their values. A product's own only come with it, in `getProduct()`. */
export const listOptions = defineAction(async ({ db }) => {
  return await db
    .query(Options)
    .where((t) => isNull(t.productId))
    .orderBy((t) => t.sortOrder)
    .with({ values: true });
});

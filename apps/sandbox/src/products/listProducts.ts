import { defineAction } from '@tradk/framework';

import { Products } from '../tables.js';

/** The app's own action: exactly the fields its product list shows. */
export const listProducts = defineAction(async ({ db }) =>
  db
    .query(Products)
    .orderBy((p) => p.name)
    .limit(50)
    .select((p) => ({ id: p.id, name: p.name, available: p.active })),
);

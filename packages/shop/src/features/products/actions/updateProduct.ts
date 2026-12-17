import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Products } from '../tables/index.js';
import type { NewProduct } from './createProduct.js';

export type ProductChanges = Partial<
  Pick<NewProduct, 'name' | 'slug' | 'description' | 'active'>
> & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateProduct = defineAction(
  async ({ db }, { id, ...changes }: ProductChanges) => {
    const [updated] = await db
      .update(Products)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, Products, id);
  },
);

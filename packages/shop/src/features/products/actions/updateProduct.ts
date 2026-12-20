import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Products } from '../tables/index.js';
import type { NewProduct } from './createProduct.js';
import { setProductFacetValues } from './setProductFacetValues.js';

export type ProductChanges = Partial<
  Pick<NewProduct, 'name' | 'slug' | 'description' | 'active' | 'facetValues'>
> & { id: string };

/** Changes the given fields, and leaves the others. Facet values are replaced by those given. */
export const updateProduct = defineAction(
  async ({ db }, { id, facetValues, ...changes }: ProductChanges) => {
    const [updated] = await db
      .update(Products)
      .set(changes)
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    const product = found(updated, Products, id);

    if (facetValues) {
      await setProductFacetValues({ productId: id, facetValues });
    }

    return product;
  },
);

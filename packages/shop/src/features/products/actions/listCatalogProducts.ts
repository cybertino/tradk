import { eq, ilike } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import {
  containing,
  pageOf,
  pageRange,
  type ListQuery,
} from '../../../shared/utils/paging.js';
import { Products } from '../tables/index.js';
import { shownVariants } from '../utils/shownVariants.js';

/**
 * The products that are shown in the shop, by name, with their images, the
 * variants that are shown and whether they can be bought. Finds them by name.
 */
export const listCatalogProducts = defineAction(
  async ({ db }, { search, page }: ListQuery = {}) => {
    const { limit, offset } = pageRange(page);

    const query = db
      .query(Products)
      .where((t) => eq(t.active, true))
      .orderBy((t) => t.name)
      .orderBy((t) => t.id)
      .limit(limit)
      .offset(offset);

    if (search) {
      query.where((t) => ilike(t.name, containing(search)));
    }

    const { rows, hasMore } = pageOf(
      await query.with({
        images: true,
        variants: { with: { optionValues: true } },
      }),
    );

    return {
      products: rows.map((product) => ({
        ...product,
        variants: shownVariants(product.variants),
      })),
      hasMore,
    };
  },
);

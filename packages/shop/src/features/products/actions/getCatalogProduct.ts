import { and, eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Products } from '../tables/index.js';
import { shownVariants } from '../utils/shownVariants.js';

/**
 * A product that's shown in the shop, by its slug: with its images, the
 * variants that are shown, whether they can be bought, and its options in the
 * order to show them.
 */
export const getCatalogProduct = defineAction(async ({ db }, slug: string) => {
  const product = await db
    .query(Products)
    .where((t) => and(eq(t.slug, slug), eq(t.active, true)))
    .with({
      images: { with: { asset: true } },
      variants: { with: { optionValues: true } },
      options: { with: { option: true } },
    })
    .first();

  const { variants, ...shown } = found(product, Products, slug);

  return { ...shown, variants: shownVariants(variants) };
});

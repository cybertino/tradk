import type { Handlers } from '@tradk/api/server';
import { and, eq, ilike, type RowOf } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { ProductVariants } from '@tradk/shop';

import type { ListQuery } from '../shared/listing.js';
import { containing, pageOf, pageRange } from '../shared/paging.js';
import { found, shopOf, type ShopTradk } from '../shared/shopTradk.js';
import type { CatalogRoutes } from './catalog.routes.js';

type Variant = RowOf<typeof ProductVariants>;

export function catalogHandlers(tradk: ShopTradk): Handlers<CatalogRoutes> {
  const { Products } = shopOf(tradk).tables;

  const listProducts = defineAction(async ({ db }, { search, page }: ListQuery) => {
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

    return pageOf(await query.with({ variants: { with: { optionValues: true } } }));
  });

  const getProduct = defineAction(({ db }, slug: string) =>
    db
      .query(Products)
      .where((t) => and(eq(t.slug, slug), eq(t.active, true)))
      .with({ variants: { with: { optionValues: true } }, options: { with: { facet: true } } })
      .first(),
  );

  return {
    listProducts: async ({ query }) => {
      const { rows, hasMore } = await listProducts(query);

      return { products: rows.map((product) => ({ ...product, variants: shown(product.variants) })), hasMore };
    },

    getProduct: async ({ params: { slug } }) => {
      const product = found(await getProduct(slug), 'products', slug);

      return {
        ...product,
        variants: shown(product.variants),
        options: product.options.map(({ facet }) => ({ facetId: facet.id, name: facet.name })),
      };
    },
  };
}

function shown<V extends Variant>(variants: V[]): (V & { available: boolean })[] {
  return variants
    .filter(({ active }) => active)
    .map((variant) => ({ ...variant, available: isAvailable(variant) }));
}

/** As far as the catalog knows. The cart also counts what's kept for others who are paying. */
function isAvailable({ unavailable, stock, reserved }: Variant): boolean {
  return !unavailable && (stock === null || stock > reserved);
}

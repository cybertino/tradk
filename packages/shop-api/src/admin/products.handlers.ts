import type { Handlers } from '@tradk/api/server';
import { eq, ilike, inArray, or } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import type { ListQuery } from '../shared/listing.js';
import { containing, pageOf, pageRange } from '../shared/paging.js';
import type { PluginsFields } from '../shared/pluginFields.js';
import { found, runWithPlugins, shopOf, type ShopTradk } from '../shared/shopTradk.js';
import type { ProductRoutes } from './products.routes.js';

/** How many products a search finds by the SKUs of their variants, at most. */
const MAX_SKU_MATCHES = 200;

export function productHandlers(
  tradk: ShopTradk,
  pluginFields: PluginsFields,
): Handlers<ProductRoutes> {
  const { tables, actions } = shopOf(tradk);
  const { Facets, Products, ProductVariants } = tables;

  const productIdsBySku = defineAction(async ({ db }, search: string) => {
    const variants = await db
      .query(ProductVariants)
      .where((t) => ilike(t.sku, containing(search)))
      .limit(MAX_SKU_MATCHES);

    return variants.map(({ productId }) => productId);
  });

  const listProducts = defineAction(async ({ db }, { search, page }: ListQuery) => {
    const { limit, offset } = pageRange(page);

    const query = db
      .query(Products)
      .orderBy((t) => t.createdAt, 'desc')
      .orderBy((t) => t.id)
      .limit(limit)
      .offset(offset);

    if (search) {
      const ids = await productIdsBySku(search);

      query.where((t) => or(ilike(t.name, containing(search)), ilike(t.slug, containing(search)), inArray(t.id, ids)));
    }

    return pageOf(await query.with({ variants: { with: { optionValues: true } } }));
  });

  const getProduct = defineAction(({ db }, id: string) =>
    db
      .query(Products)
      .where((t) => eq(t.id, id))
      .with({
        variants: { with: { optionValues: true } },
        options: { with: { facet: { with: { values: true } } } },
      })
      .first(),
  );

  const listFacets = defineAction(async ({ db }) => {
    return await db
      .query(Facets)
      .orderBy((t) => t.sortOrder)
      .with({ values: true });
  });

  return {
    listProducts: async ({ query }) => {
      const { rows, hasMore } = await listProducts(query);

      return { products: rows, hasMore };
    },

    getProduct: async ({ params: { id } }) => found(await getProduct(id), 'products', id),
    createProduct: ({ body }) => actions.createProduct(body),

    updateProduct: async ({ params: { id }, body }) => {
      await runWithPlugins(actions.updateProduct, pluginFields, { id, body });
    },

    deleteProduct: async ({ params: { id } }) => {
      await actions.deleteProduct(id);
    },

    createVariant: ({ params: { id }, body }) => actions.createProductVariant({ ...body, productId: id }),

    updateVariant: async ({ params: { id }, body }) => {
      await runWithPlugins(actions.updateProductVariant, pluginFields, { id, body });
    },

    deleteVariant: async ({ params: { id } }) => {
      await actions.deleteProductVariant(id);
    },

    reorderVariants: async ({ params: { id }, body: { ids } }) => {
      await actions.reorderProductVariants({ productId: id, ids });
    },

    listFacets: async () => ({ facets: await listFacets() }),
  };
}

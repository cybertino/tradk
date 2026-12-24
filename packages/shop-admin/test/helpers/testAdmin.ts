import { createApi, type Handlers } from '@tradk/api/server';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk } from '@tradk/framework';
import loyalty from '@tradk/loyalty';
import shop from '@tradk/shop';
import Fastify from 'fastify';
import { vi } from 'vitest';
import { z } from 'zod';

import { createTestDb } from '../../../postgres/test/helpers/testDb.js';
import { shopAdminRoutes } from '../../src/routes.js';

/** An app's contract: the shop's admin with a plugin's fields. */
export const routes = shopAdminRoutes({
  customer: { loyalty: z.object({ points: z.int() }) },
  customerChanges: {
    loyalty: z.object({ points: z.int().nonnegative() }).optional(),
  },
});

type ShopTradk = ReturnType<typeof createShopTradk>;

function createShopTradk(driver: Parameters<typeof createTradk>[0]['db']) {
  return createTradk({ db: driver, core: shop, plugins: { loyalty } });
}

/** What an app's server does: calls the shop's actions. */
function handlersOf({ actions }: ShopTradk): Handlers<typeof routes> {
  return {
    listCustomers: ({ query }) => actions.listCustomers(query),
    getCustomer: ({ params: { id } }) => actions.getCustomer(id),

    updateCustomer: async ({
      params: { id },
      body: { loyalty: loyaltyChanges, ...changes },
    }) => {
      await actions.updateCustomer(
        { ...changes, id },
        { loyalty: loyaltyChanges },
      );
    },

    listProducts: ({ query }) => actions.listProducts(query),
    getProduct: async ({ params: { id } }) => {
      const product = await actions.getProduct(id);

      return {
        ...product,
        images: product.images.map(({ asset, ...image }) => ({
          ...image,
          url: asset.key,
        })),
      };
    },
    createProduct: ({ body }) => actions.createProduct(body),

    updateProduct: async ({ params: { id }, body }) => {
      await actions.updateProduct({ ...body, id });
    },

    deleteProduct: async ({ params: { id } }) => {
      await actions.deleteProduct(id);
    },

    setProductOptions: async ({ params: { id }, body }) => {
      await actions.setProductOptions({ ...body, productId: id });
    },

    createImage: ({ params: { id }, body }) =>
      actions.createProductImage({ ...body, productId: id }),

    updateImage: async ({ params: { id }, body }) => {
      await actions.updateProductImage({ ...body, id });
    },

    deleteImage: async ({ params: { id } }) => {
      await actions.deleteProductImage(id);
    },

    reorderImages: async ({ params: { id }, body: { ids } }) => {
      await actions.reorderProductImages({ productId: id, ids });
    },

    createVariant: ({ params: { id }, body }) =>
      actions.createProductVariant({ ...body, productId: id }),

    updateVariant: async ({ params: { id }, body }) => {
      await actions.updateProductVariant({ ...body, id });
    },

    deleteVariant: async ({ params: { id } }) => {
      await actions.deleteProductVariant(id);
    },

    reorderVariants: async ({ params: { id }, body: { ids } }) => {
      await actions.reorderProductVariants({ productId: id, ids });
    },

    listProductOptions: async () => ({
      options: await actions.listProductOptions(),
    }),

    listFacets: async () => ({ facets: await actions.listFacets() }),
    getFacet: ({ params: { id } }) => actions.getFacet(id),
    createFacet: ({ body }) => actions.createFacet(body),

    updateFacet: async ({ params: { id }, body }) => {
      await actions.updateFacet({ ...body, id });
    },

    deleteFacet: async ({ params: { id } }) => {
      await actions.deleteFacet(id);
    },

    reorderFacets: async ({ body: { ids } }) => {
      await actions.reorderFacets(ids);
    },

    listQuotes: ({ query }) => actions.listQuotes(query),
    getQuote: ({ params: { id } }) => actions.getQuote(id),

    listOrders: ({ query }) => actions.listOrders(query),
    getOrder: ({ params: { id } }) => actions.getOrder(id),

    cancelOrder: async ({ params: { id } }) => {
      await actions.cancelOrder(id);
    },

    completeOrder: async ({ params: { id } }) => {
      await actions.completeOrder(id);
    },
  };
}

/** The shop with a plugin, in a database of its own, and the admin's API on Fastify. */
export async function createTestAdmin() {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  const testDb = await createTestDb([]);
  const tradk = createShopTradk(testDb.driver);

  await tradk.start();

  const api = createApi(routes, handlersOf(tradk), { authorize: () => true });
  // A request may still be under way when a test is done
  const fastify = Fastify({ forceCloseConnections: true });

  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(fastifyApi, { api, prefix: '/api/admin' });

  return {
    db: testDb.db,
    tradk,
    apiUrl: `${await fastify.listen({ port: 0 })}/api/admin`,

    drop: async () => {
      await fastify.close();
      await testDb.drop();
    },
  };
}

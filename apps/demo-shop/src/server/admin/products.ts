import type { Handlers } from '@tradk/api/server';

import type { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const productHandlers = {
  listProducts: ({ query }) => actions.listProducts(query),
  getProduct: ({ params: { id } }) => actions.getProduct(id),
  createProduct: ({ body }) => actions.createProduct(body),

  updateProduct: async ({ params: { id }, body }) => {
    await actions.updateProduct({ ...body, id });
  },

  deleteProduct: async ({ params: { id } }) => {
    await actions.deleteProduct(id);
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

  listFacets: async () => ({ facets: await actions.listFacets() }),
} satisfies Partial<Handlers<typeof adminRoutes>>;

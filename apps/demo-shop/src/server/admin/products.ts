import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const productHandlers = defineHandlers(adminRoutes, {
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

  listProductOptions: async () => ({
    options: await actions.listProductOptions(),
  }),
});

import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';
import { withImageUrls } from '../withImageUrls';

const { actions } = tradk;

export const productHandlers = defineHandlers(adminRoutes, {
  listProducts: ({ query }) => actions.listProducts(query),
  getProduct: async ({ params: { id } }) =>
    withImageUrls(await actions.getProduct(id)),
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
});

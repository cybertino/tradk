import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { createProduct } from '../actions.js';
import { listProducts } from './listProducts.js';

const NewProduct = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullish(),
  sku: z.string().min(1),
  /** In the currency's smallest unit, e.g. cents. */
  price: z.int().nonnegative(),
  stock: z.int().nonnegative().nullish(),
});

/** Endpoints shaped for this app's front end, built from actions. */
export const productRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/products', async () => listProducts());

  fastify.post('/products', async (request, reply) => {
    const { sku, price, stock, ...fields } = NewProduct.parse(request.body);

    // This app's products have no options, so each has one variant
    const product = await createProduct({ ...fields, variants: [{ sku, price, stock }] });

    return reply.status(201).send(product);
  });
};

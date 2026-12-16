import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { createProduct } from '../actions.js';
import { listProducts } from './listProducts.js';

const NewProduct = z.object({
  name: z.string().min(1),
  description: z.string().nullish(),
});

/** Endpoints shaped for this app's front end, built from actions. */
export const productRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/products', async () => listProducts());

  fastify.post('/products', async (request, reply) => {
    const product = await createProduct(NewProduct.parse(request.body));

    return reply.status(201).send(product);
  });
};

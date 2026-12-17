import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { fastifyTradk } from '@tradk/fastify';
import { ActionError } from '@tradk/framework';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

import { cartRoutes } from './carts/carts.routes.js';
import { orderRoutes } from './orders/orders.routes.js';
import { auth } from './plugins/auth.js';
import { productRoutes } from './products/products.routes.js';
import { quoteRoutes } from './quotes/quotes.routes.js';
import { tradk } from './tradk.js';

/** The app's HTTP server: plain Fastify, with an execution context for actions in each request. */
export async function createServer(): Promise<FastifyInstance> {
  const fastify = Fastify();

  fastify.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({ message: 'Invalid request', issues: error.issues });
    }

    if (error instanceof ActionError) {
      const { code, message, details } = error;

      // Everything else an action refuses conflicts with how things are now
      return reply.status(code === 'NOT_FOUND' ? 404 : 409).send({ code, message, details });
    }

    return reply.send(error);
  });

  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(helmet);
  await fastify.register(cors, { origin: ['http://localhost:5173'], credentials: true });
  await fastify.register(auth, { tokens: { 'dev-token': { id: '1', name: 'Ada' } } });

  await fastify.register(productRoutes);
  await fastify.register(cartRoutes);
  await fastify.register(quoteRoutes);
  await fastify.register(orderRoutes);

  return fastify;
}

import type { FastifyPluginAsync } from 'fastify';

import { cancelOrder, completeOrder } from '../actions.js';
import { idParam } from '../shared/idParam.js';

/** For the shop's staff: all its routes need a signed-in user. */
export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('onRequest', async (request, reply) => {
    if (!request.user) {
      return reply.status(401).send({ message: 'Sign in first' });
    }
  });

  fastify.post('/orders/:id/cancel', async (request) => cancelOrder(idParam(request)));

  fastify.post('/orders/:id/complete', async (request) => completeOrder(idParam(request)));
};

import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { useFastify } from '@tradk/fastify';

import { auth } from './plugins/auth.js';

/** The app's HTTP server. What the routes get from each request is the app's `routeContext` (src/index.ts). */
export const server = useFastify({
  setup: (fastify) => {
    fastify.register(helmet);
    fastify.register(cors, {
      origin: ['http://localhost:5173'],
      credentials: true,
    });
    fastify.register(auth, {
      tokens: { 'dev-token': { id: '1', name: 'Ada' } },
    });
  },
});

import { createClient } from '@tradk/api';
import { implement } from '@tradk/api/server';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk } from '@tradk/framework';
import shop from '@tradk/shop';
import Fastify from 'fastify';
import { vi } from 'vitest';

import { createTestDb } from '../../../postgres/test/helpers/testDb.js';
import { createAppRoutes } from '../../src/app.js';
import { createAppHandlers } from '../../src/app/server.js';

/** The shop in a database of its own, and a client of its app API on Fastify. */
export async function createTestApp() {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  const testDb = await createTestDb([]);
  const tradk = createTradk({ db: testDb.driver, core: shop, plugins: {} });

  await tradk.start();

  const routes = createAppRoutes();
  const api = implement(routes, createAppHandlers(tradk, { currency: 'EUR' }), { authorize: () => true });
  const fastify = Fastify();

  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(fastifyApi, { api });

  return {
    tradk,
    client: createClient(routes, await fastify.listen({ port: 0 })),

    drop: async () => {
      await fastify.close();
      await testDb.drop();
    },
  };
}

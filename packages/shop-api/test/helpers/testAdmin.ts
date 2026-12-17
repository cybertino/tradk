import { implement } from '@tradk/api/server';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk } from '@tradk/framework';
import loyalty from '@tradk/loyalty';
import shop from '@tradk/shop';
import Fastify from 'fastify';
import { vi } from 'vitest';
import { z } from 'zod';

import { createTestDb } from '../../../postgres/test/helpers/testDb.js';
import { createAdminRoutes } from '../../src/admin.js';
import { createAdminHandlers } from '../../src/admin/server.js';

/** What this app's contract has of its plugin. */
export const pluginFields = {
  loyalty: {
    Customers: {
      columns: z.object({ points: z.int() }),
      changes: z.object({ points: z.int().nonnegative() }),
    },
  },
};

export const routes = createAdminRoutes(pluginFields);

/** The shop with a plugin, in a database of its own, and its admin API on Fastify. */
export async function createTestAdmin() {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  const testDb = await createTestDb([]);
  const tradk = createTradk({ db: testDb.driver, core: shop, plugins: { loyalty } });

  await tradk.start();

  const api = implement(routes, createAdminHandlers(tradk, { pluginFields }), {
    authorize: ({ headers }) => headers['x-blocked'] === undefined,
  });

  const fastify = Fastify();

  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(fastifyApi, { api, prefix: '/api/admin' });

  return {
    db: testDb.db,
    tradk,
    api,
    apiUrl: `${await fastify.listen({ port: 0 })}/api/admin`,

    drop: async () => {
      await fastify.close();
      await testDb.drop();
    },
  };
}

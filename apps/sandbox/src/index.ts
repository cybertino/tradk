import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { createApp } from '@tradk/app';
import shop from '@tradk/shop';
import { useFastify } from '@tradk/fastify';
import { usePostgres } from '@tradk/postgres';

import { auth } from './plugins/auth.js';
// import {
//   createUserHandler,
//   getUserHandler,
//   importUsersHandler,
// } from './serverExample.js';

// The example routes, served like a module's routes
// const examplesModule = {
//   routes: [getUserHandler, createUserHandler, importUsersHandler],
// };

const app = createApp({
  db: usePostgres({
    host: 'localhost',
    port: 5432,
    database: 'tradk',
    // Same variables as tradk.cli.yaml; `pnpm start` loads them from .env
    user: process.env.TRADK_DB_USER,
    password: process.env.TRADK_DB_PASSWORD,
  }),
  server: useFastify({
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
    context: (request) => ({ user: request.user, requestId: request.id }),
  }),
  modules: [shop],
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, stopping`);

  await app.stop();

  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

await app.start();

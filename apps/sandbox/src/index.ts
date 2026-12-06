import { createApp } from '@tradk/app';
import shop from '@tradk/shop';
import { usePostgres } from '@tradk/postgres';

import { server } from './server.js';
// The example routes are the app's own module: add `examples` to `modules`
// below, and `requestId: request.id` to `routeContext`
// import examples from './serverExample.js';

const app = createApp({
  db: usePostgres({
    host: 'localhost',
    port: 5432,
    database: 'tradk',
    // Same variables as tradk.cli.yaml; `pnpm start` loads them from .env
    user: process.env.TRADK_DB_USER,
    password: process.env.TRADK_DB_PASSWORD,
  }),
  server,
  modules: [shop],
  routeContext: (request) => ({ user: request.user }),
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, stopping`);

  await app.stop();

  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

await app.start();

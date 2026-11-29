import { createApp } from '@tradk/app';
import demoModule from '@tradk/demo-module';
import { usePostgres } from '@tradk/postgres';

const app = createApp({
  db: usePostgres({
    host: 'localhost',
    port: 5432,
    database: 'tradk',
  }),
  modules: [demoModule],
});

await app.start();
await app.stop();

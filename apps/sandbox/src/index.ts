import { createApp } from '@tradk/app';
import { usePostgres } from '@tradk/postgres';
import demoModule from '@tradk/demo-module';

const app = createApp({
  db: usePostgres({
    host: 'localhost',
    port: 5432,
    database: 'tradk',
  }),
  modules: [demoModule],
});

app.run();

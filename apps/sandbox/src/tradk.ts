import { createTradk } from '@tradk/framework';
import { usePostgres } from '@tradk/postgres';
import shop from '@tradk/shop';

/** The shop, its plugins and their database. Knows nothing about HTTP. */
export const tradk = createTradk({
  db: usePostgres({
    host: 'localhost',
    port: 5432,
    database: 'tradk',
    // Same variables as tradk.yaml; `pnpm start` loads them from .env
    user: process.env.TRADK_DB_USER,
    password: process.env.TRADK_DB_PASSWORD,
  }),
  core: shop,
  plugins: {},
});

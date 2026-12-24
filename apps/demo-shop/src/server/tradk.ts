import { createTradk } from '@tradk/framework';
import loyalty from '@tradk/loyalty';
import { usePostgres } from '@tradk/postgres';
import shop from '@tradk/shop';

import { assets } from './assets.ts';
import { mailer, sentEmails } from './mailer.ts';
import { onOrderPlaced } from './onOrderPlaced.ts';
import { sentSms, texter } from './texter.ts';

/** By default, in the Postgres for tests (`pnpm test:db`), which forgets everything when it stops. */
export const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://tradk:tradk@localhost:5433/demo_shop';

function create() {
  return createTradk({
    db: usePostgres({ connectionString: databaseUrl }),
    core: shop,
    plugins: { loyalty, emailLog: sentEmails, smsLog: sentSms },
    jobs: { ...mailer.jobs, ...texter.jobs, ...assets.jobs },
    on: { orderPlaced: onOrderPlaced, assetDeleted: assets.onDeleted },
  });
}

// In development Next.js runs this file again after changes, and each instance would open its own connections
const shared = globalThis as { tradk?: ReturnType<typeof create> };

export const tradk = (shared.tradk ??= create());

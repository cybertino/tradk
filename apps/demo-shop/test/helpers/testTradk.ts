import { createTradk } from '@tradk/framework';
import loyalty from '@tradk/loyalty';
import shop from '@tradk/shop';

import { assets } from '../../src/server/assets';
import { mailer, sentEmails } from '../../src/server/mailer';
import { sentSms, texter } from '../../src/server/texter';
import {
  createTestDb,
  type TestDb,
} from '../../../../packages/postgres/test/helpers/testDb.js';

const testDbs: TestDb[] = [];

/**
 * In place of `src/server/tradk`, whose instance connects to the database for development:
 *
 *   vi.mock('../src/server/tradk', () => import('./helpers/testTradk').then((test) => test.testTradkModule()));
 */
export async function testTradkModule() {
  const testDb = await createTestDb([]);

  testDbs.push(testDb);

  return {
    tradk: createTradk({
      db: testDb.driver,
      core: shop,
      plugins: { loyalty, emailLog: sentEmails, smsLog: sentSms },
      jobs: { ...mailer.jobs, ...texter.jobs, ...assets.jobs },
      on: { assetDeleted: assets.onDeleted },
    }),
  };
}

export async function dropTestDbs(): Promise<void> {
  await Promise.all(testDbs.map((testDb) => testDb.drop()));
}

type RouteFile = Record<string, (request: Request) => Promise<Response>>;

/** Next.js's part: a `fetch` that passes requests to the route files, by their base path. */
export function routeFilesFetch(routeFiles: Record<string, RouteFile>) {
  return (url: string, init: RequestInit = {}): Promise<Response> => {
    const { pathname, search } = new URL(url, 'http://localhost');
    const basePath = Object.keys(routeFiles).find((path) =>
      pathname.startsWith(path),
    );

    if (!basePath) {
      throw new Error(`No route file for ${pathname}.`);
    }

    const method = init.method ?? 'GET';

    return routeFiles[basePath]![method]!(
      new Request(`http://localhost${pathname}${search}`, init),
    );
  };
}

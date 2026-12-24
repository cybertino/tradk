import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { GET } from '../src/app/api/admin/documents/[orderId]/[name]/route';
import { quoteNumber } from '../src/documents/quoteNumber';
import { documents } from '../src/server/documents';
import { tradk } from '../src/server/tradk';
import { placeTestOrder } from './helpers/placeTestOrder';
import { dropTestDbs } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

// The fonts are found from the app's directory, where commands run
vi.hoisted(() =>
  vi
    .spyOn(process, 'cwd')
    .mockReturnValue(
      decodeURIComponent(new URL('..', import.meta.url).pathname),
    ),
);

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'development');
  await tradk.start();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await dropTestDbs();
});

const get = (orderId: string, name: string) =>
  GET(new Request('http://localhost'), {
    params: Promise.resolve({ orderId, name }),
  });

it("makes an order's summary and its quote", async () => {
  const { id, number, quoteId } = await placeTestOrder(tradk);
  const summary = await get(id, 'summary');
  const quote = await get(id, 'quote');

  expect(summary.headers.get('content-type')).toBe('application/pdf');
  expect(summary.headers.get('content-disposition')).toContain(
    `order-${number}.pdf`,
  );
  expect((await summary.text()).startsWith('%PDF-')).toBe(true);
  expect(quote.headers.get('content-disposition')).toContain(
    `quote-${quoteNumber(quoteId)}.pdf`,
  );
});

it('finds only documents of orders', async () => {
  const { id } = await placeTestOrder(tradk);

  expect((await get(id, 'other')).status).toBe(404);
  expect((await get(randomUUID(), 'summary')).status).toBe(404);
  expect((await get('1', 'summary')).status).toBe(404);
});

it('is only for the staff', async () => {
  vi.stubEnv('NODE_ENV', 'production');

  expect((await get(randomUUID(), 'summary')).status).toBe(401);

  vi.stubEnv('NODE_ENV', 'development');
});

it('renders all of the samples', async () => {
  for (const [name, { samples }] of Object.entries(documents.documents)) {
    for (const data of Object.values(samples!)) {
      const { content } = await documents.renderData(name as 'quote', data);

      expect(content.length).toBeGreaterThan(1000);
    }
  }
});

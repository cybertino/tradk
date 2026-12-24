import { readdir, rm } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { POST } from '../src/app/api/admin/uploads/route';
import { GET } from '../src/app/uploads/[...key]/route';
import { tradk } from '../src/server/tradk';
import { dropTestDbs } from './helpers/testTradk';

vi.mock('../src/server/tradk', () =>
  import('./helpers/testTradk').then((test) => test.testTradkModule()),
);

// Before the app's files are loaded, which read it
const directory = await vi.hoisted(async () => {
  const { mkdtemp } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const created = await mkdtemp(`${tmpdir()}/tradk-uploads-`);

  process.env.UPLOADS_DIR = created;

  return created;
});

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.stubEnv('NODE_ENV', 'development');
  await tradk.start();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  delete process.env.UPLOADS_DIR;
  await dropTestDbs();
  await rm(directory, { recursive: true });
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const upload = (name: string, body: Uint8Array<ArrayBuffer>) =>
  POST(
    new Request('http://localhost/api/admin/uploads', {
      method: 'POST',
      headers: { 'x-filename': encodeURIComponent(name) },
      body,
    }),
  );

const read = (url: string) => GET(new Request(`http://localhost${url}`));

/** Runs a worker until no job is left. */
async function work(): Promise<void> {
  const controller = new AbortController();
  const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

  await vi.waitFor(async () => expect(await readdir(directory)).toEqual([]));
  controller.abort();
  await working;
}

it("stores a product's image until the product is deleted", async () => {
  const response = await upload('Кружка.png', PNG);
  const asset = (await response.json()) as { id: string; url: string };
  const params = await tradk.run(() =>
    tradk.actions.createProduct({
      name: 'Mug',
      slug: 'mug',
      images: [{ assetId: asset.id }],
      variants: [{ sku: 'MUG', price: 1 }],
    }),
  );
  const product = await tradk.run(() => tradk.actions.getProduct(params.id));

  expect(response.status).toBe(201);
  expect(product.images[0]!.assetId).toBe(asset.id);

  const file = await read(asset.url);

  expect(file.headers.get('content-type')).toBe('image/png');
  expect(new Uint8Array(await file.arrayBuffer())).toEqual(PNG);

  await tradk.run(() => tradk.actions.deleteProduct(params.id));
  await work();

  expect((await read(asset.url)).status).toBe(404);
});

it('refuses other types and, without sign-in, production', async () => {
  expect((await upload('a.svg', PNG)).status).toBe(415);
  expect((await upload('a.pdf', PNG)).status).toBe(415);
  expect((await upload('', PNG)).status).toBe(400);

  vi.stubEnv('NODE_ENV', 'production');
  expect((await upload('a.png', PNG)).status).toBe(401);
  vi.stubEnv('NODE_ENV', 'development');
});

it('only reads what was uploaded', async () => {
  expect((await read('/uploads/..%2Fpackage.json')).status).toBe(404);
});

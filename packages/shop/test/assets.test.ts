import { eq } from '@tradk/db';
import { createTradk, type EventPayload, type Tradk } from '@tradk/framework';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import {
  createTestDb,
  toPackageMigrations,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import shop, { Assets, type assetDeleted, type Shop } from '../src/index.js';
import migrations from '../src/migrations/index.js';

let testDb: TestDb;
let tradk: Tradk<Shop, {}>;
const deleted: EventPayload<typeof assetDeleted>[] = [];

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: {},
    on: {
      assetDeleted: (_context, asset) => {
        deleted.push(asset);
      },
    },
  });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  await testDb.sql('delete from shop.products');
  await testDb.sql('delete from shop.assets');
  deleted.length = 0;
});

let count = 0;

const createAsset = async (contentType = 'image/png') => {
  const key = `${++count}.png`;
  const { id } = await tradk.run(() =>
    tradk.actions.createAsset({
      storage: 'local',
      key,
      filename: 'mug.png',
      contentType,
      size: 3_000_000_000,
    }),
  );

  return { id, storage: 'local', key };
};

const createProduct = (...assetIds: string[]) => {
  const slug = `mug-${++count}`;

  return tradk.run(() =>
    tradk.actions.createProduct({
      name: 'Mug',
      slug,
      images: assetIds.map((assetId) => ({ assetId })),
      variants: [{ sku: slug, price: 1 }],
    }),
  );
};

const getProduct = (id: string) =>
  tradk.run(() => tradk.actions.getProduct(id));

const pass = (hours: number) =>
  testDb.sql(
    `update shop.assets set check_use_at = check_use_at - interval '${hours} hours'`,
  );

/** Runs a worker until no job is left. */
async function work(): Promise<void> {
  const controller = new AbortController();
  const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

  try {
    await vi.waitFor(async () =>
      expect(await testDb.sql('select id from tradk.jobs')).toEqual([]),
    );
  } finally {
    controller.abort();

    await working;
  }
}

it('are deleted a day after they were added, if nothing has them', async () => {
  const used = await createAsset();
  const unused = await createAsset();

  await createProduct(used.id);
  await pass(23);
  await work();

  expect(deleted).toEqual([]);

  await pass(1);
  await createAsset();
  await work();

  expect(deleted).toEqual([unused]);
  expect(
    await testDb.db
      .query(Assets)
      .where((t) => eq(t.id, used.id))
      .first(),
  ).toMatchObject({ size: 3_000_000_000, checkUseAt: null });
});

it('stay while another product has them', async () => {
  const asset = await createAsset();
  const first = await createProduct(asset.id);
  const second = await createProduct(asset.id);

  await tradk.run(() => tradk.actions.deleteProduct(first.id));
  await work();

  expect(deleted).toEqual([]);

  const [image] = (await getProduct(second.id)).images;

  expect(image!.asset).toMatchObject(asset);

  await tradk.run(() => tradk.actions.deleteProductImage(image!.id));
  await work();

  expect(deleted).toEqual([asset]);
});

it("are a product's image only if they're images", async () => {
  const { id } = await createAsset('application/pdf');

  await expect(createProduct(id)).rejects.toMatchObject({
    code: 'ASSET_NOT_IMAGE',
    details: { assetId: id },
  });
});

it('can be somewhere else', async () => {
  const url = 'https://example.com/mug.png';
  const { id } = await tradk.run(() => tradk.actions.createAsset({ url }));
  const product = await createProduct(id);

  expect((await getProduct(product.id)).images[0]!.asset).toMatchObject({
    storage: null,
    key: url,
    size: null,
  });
});

it("take over the images' URLs when the shop is updated", async () => {
  const all = [...migrations.migrations];
  const added = all.findIndex(({ id }) => id.endsWith('_add_assets'));
  const until = (end: number) => ({
    namespace: 'shop',
    tables: [],
    migrations: all.slice(0, end),
  });
  const old = await createTestDb([until(added)]);

  try {
    await old.sql(`
      with product as (
        insert into shop.products (name, slug) values ('Mug', 'mug') returning id
      )
      insert into shop.product_images (product_id, url, sort_order)
        select id, url, sort_order from product, (values ('/a.png', 1), ('/b.png', 2)) as image (url, sort_order);
    `);
    await old.driver.applyMigrations([toPackageMigrations(until(added + 1))]);

    expect(
      await old.sql(`
        select key, storage, check_use_at from shop.product_images
        join shop.assets on assets.id = asset_id order by sort_order
      `),
    ).toEqual([
      { key: '/a.png', storage: null, check_use_at: null },
      { key: '/b.png', storage: null, check_use_at: null },
    ]);
  } finally {
    await old.drop();
  }
});

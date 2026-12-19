import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import {
  createTestDb,
  toPackageMigrations,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import migrations from '../src/migrations/index.js';

const ADD_OPTIONS = '20261219100000_add_options';

const all = [...migrations.migrations];
const added = all.findIndex(({ id }) => id === ADD_OPTIONS);

const shopWith = (count: number) => ({
  namespace: 'shop',
  tables: [],
  migrations: all.slice(0, count),
});

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let testDb: TestDb;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([shopWith(added)]);
});

afterAll(async () => {
  await testDb?.drop();
});

const rows = (query: string) => testDb.sql(query);

const [size, material, s, m, cotton, shirt, variant] = [
  1, 2, 3, 4, 5, 6, 7,
].map(uuid);

it('moves the facets used as options, and back', async () => {
  await testDb.sql(`
    insert into shop.facets (id, code, name) values
      ('${size}', 'size', 'Size'), ('${material}', 'material', 'Material');
    insert into shop.facet_values (id, facet_id, code, name, sort_order) values
      ('${s}', '${size}', 's', 'S', 10), ('${m}', '${size}', 'm', 'M', 20),
      ('${cotton}', '${material}', 'cotton', 'Cotton', 10);
    insert into shop.products (id, name, slug) values ('${shirt}', 'Shirt', 'shirt');
    insert into shop.product_options (product_id, facet_id) values ('${shirt}', '${size}');
    insert into shop.product_variants (id, product_id, sku, price, options_key)
      values ('${variant}', '${shirt}', 'shirt', 1, '${s}');
    insert into shop.variant_facet_values (variant_id, facet_value_id) values ('${variant}', '${s}');
  `);

  await testDb.driver.applyMigrations([
    toPackageMigrations(shopWith(added + 1)),
  ]);

  expect(await rows('select id, product_id, code from shop.options')).toEqual([
    { id: size, product_id: null, code: 'size' },
  ]);
  expect(
    await rows(
      'select id, option_id, sort_order from shop.option_values order by sort_order',
    ),
  ).toEqual([
    { id: s, option_id: size, sort_order: 10 },
    { id: m, option_id: size, sort_order: 20 },
  ]);
  expect(await rows('select option_id from shop.product_options')).toEqual([
    { option_id: size },
  ]);
  expect(await rows('select * from shop.variant_option_values')).toEqual([
    { variant_id: variant, option_value_id: s },
  ]);
  expect(await rows('select id from shop.facets')).toHaveLength(2);

  // One more, which has no facet yet
  const [color, red] = [uuid(8), uuid(9)];

  await testDb.sql(`
    insert into shop.options (id, code, name) values ('${color}', 'color', 'Color');
    insert into shop.option_values (id, option_id, code, name) values ('${red}', '${color}', 'red', 'Red');
  `);

  await testDb.driver.revertMigrations([
    toPackageMigrations(shopWith(added + 1)),
  ]);

  expect(await rows('select * from shop.variant_facet_values')).toEqual([
    { variant_id: variant, facet_value_id: s },
  ]);
  expect(
    await rows(`select facet_id from shop.facet_values where id = '${red}'`),
  ).toEqual([{ facet_id: color }]);
  expect(await rows('select id from shop.facets')).toHaveLength(3);
});

it('renames the tables of the options, and back', async () => {
  const shop = [toPackageMigrations(shopWith(added + 2))];

  await testDb.driver.applyMigrations(shop);

  const { id: option } = (
    await rows("select id from shop.product_options where code = 'size'")
  )[0]!;

  expect(await rows('select * from shop.product_option_links')).toMatchObject([
    { product_id: shirt, option_id: option },
  ]);
  expect(
    await rows(
      `select code from shop.product_option_values where option_id = '${option}' order by code`,
    ),
  ).toEqual([{ code: 'm' }, { code: 's' }]);

  await testDb.driver.revertMigrations(shop);

  expect(await rows('select * from shop.variant_facet_values')).toEqual([
    { variant_id: variant, facet_value_id: s },
  ]);
});

import {
  defineMigration,
  type MigrationContext,
  type PackageMigrations,
} from '@tradk/db';
import { sql, type Kysely } from 'kysely';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestDb, type TestDb } from './helpers/testDb.js';

const id = { name: 'id', type: { kind: 'integer' }, notNull: true } as const;

const createProducts = defineMigration({
  id: '20261216000001_create_products',
  version: null,

  up: (ctx) =>
    ctx.createTable('products', {
      columns: [id],
      primaryKey: { name: 'products_pkey', columns: ['id'] },
    }),
});

/** Two tables that reference each other, and a column that references one of them. */
const createReviews = defineMigration({
  id: '20261216000002_create_reviews',
  version: null,
  core: '0.0.0',

  async up(ctx) {
    await createTable(ctx, 'authors', 'best_review_id');
    await createTable(ctx, 'reviews', 'author_id');

    await addForeignKey(ctx, 'authors', 'best_review_id', 'reviews');
    await addForeignKey(ctx, 'reviews', 'author_id', 'authors');

    const products = ctx.coreTable('products');

    await products.addColumn({ name: 'top_id', type: { kind: 'integer' } });
    await products.addUnique({
      name: 'products_top_id_key',
      columns: ['top_id'],
    });
    await products.addForeignKey({
      name: 'products_top_id_fkey',
      columns: ['top_id'],
      references: { table: 'reviews', columns: ['id'] },
    });
  },
});

const addRating = defineMigration({
  id: '20261216000003_add_rating',
  version: null,
  core: '0.0.0',

  up: (ctx) =>
    ctx
      .coreTable('products')
      .addColumn({ name: 'rating', type: { kind: 'integer' } }),
});

async function createTable(
  ctx: MigrationContext,
  name: string,
  column: string,
): Promise<void> {
  await ctx.createTable(name, {
    columns: [id, { name: column, type: { kind: 'integer' } }],
    primaryKey: { name: `${name}_pkey`, columns: ['id'] },
  });
}

async function addForeignKey(
  ctx: MigrationContext,
  table: string,
  column: string,
  target: string,
): Promise<void> {
  await ctx.addForeignKey(table, {
    name: `${table}_${column}_fkey`,
    columns: [column],
    references: { table: target, columns: ['id'] },
  });
}

const shop: PackageMigrations = {
  name: '@test/shop',
  version: '0.0.0',
  namespace: 'shop',
  local: true,
  migrations: [createProducts],
};

/** The plugin under one of the app's keys. */
function reviews(
  key: string,
  namespace: string,
  migrations = [createReviews],
): PackageMigrations {
  return {
    name: '@test/reviews',
    version: '0.0.0',
    local: true,
    namespace,
    key,
    migrations,
  };
}

let testDb: TestDb;

beforeEach(async () => {
  testDb = await createTestDb([]);

  await testDb.driver.applyMigrations([shop, reviews('yoyo', 'yoyo')]);
});

afterEach(async () => {
  await testDb?.drop();
});

async function rows(query: string): Promise<unknown[]> {
  const { executor } = testDb.driver as unknown as { executor: Kysely<any> };

  return (await sql.raw(query).execute(executor)).rows;
}

async function names(query: string): Promise<string[]> {
  return ((await rows(query)) as { name: string }[]).map((row) => row.name);
}

const productColumns = () =>
  names(`select column_name as name from information_schema.columns
    where table_schema = 'shop' and table_name = 'products' order by ordinal_position`);

const productConstraints = () =>
  names(`select conname as name from pg_constraint
    where conrelid = 'shop.products'::regclass and contype <> 'n' order by conname`);

const schemas = () =>
  names(
    "select nspname as name from pg_namespace where nspname in ('shop', 'yoyo', 'best_reviews') order by nspname",
  );

const trackedNamespaces = () =>
  names(
    "select distinct namespace as name from tradk.migrations where package = '@test/reviews'",
  );

describe('renamePlugin', () => {
  const renamed = [shop, reviews('bestReviews', 'best_reviews')];

  it('renames its namespace, columns and constraints, and keeps the data', async () => {
    await rows('insert into yoyo.reviews (id) values (7)');
    await rows('insert into shop.products (id, yoyo_top_id) values (1, 7)');

    await testDb.driver.renamePlugin(renamed, 'yoyo', 'bestReviews');

    expect(await schemas()).toEqual(['best_reviews', 'shop']);
    expect(await rows('select * from shop.products')).toEqual([
      { id: 1, best_reviews_top_id: 7 },
    ]);
    expect(await rows('select id from best_reviews.reviews')).toEqual([
      { id: 7 },
    ]);
    expect(await productConstraints()).toEqual([
      'best_reviews_products_top_id_fkey',
      'best_reviews_products_top_id_key',
      'products_pkey',
    ]);
  });

  it('lets later migrations run with the new key', async () => {
    const updated = [
      shop,
      reviews('bestReviews', 'best_reviews', [createReviews, addRating]),
    ];

    await expect(testDb.driver.applyMigrations(updated)).rejects.toThrow(
      'tradk plugin rename yoyo bestReviews',
    );

    // The pending migration's column doesn't exist yet
    await testDb.driver.renamePlugin(updated, 'yoyo', 'bestReviews');
    await testDb.driver.applyMigrations(updated);

    expect(await productColumns()).toEqual([
      'id',
      'best_reviews_top_id',
      'best_reviews_rating',
    ]);
  });

  it('changes nothing when it fails', async () => {
    await rows(
      'alter table shop.products add column best_reviews_top_id integer',
    );

    await expect(
      testDb.driver.renamePlugin(renamed, 'yoyo', 'bestReviews'),
    ).rejects.toThrow('already exists');

    await rows('alter table shop.products drop column best_reviews_top_id');
    await rows('create schema best_reviews');

    await expect(
      testDb.driver.renamePlugin(renamed, 'yoyo', 'bestReviews'),
    ).rejects.toThrow('already exists');

    expect(await productColumns()).toEqual(['id', 'yoyo_top_id']);
    expect(await trackedNamespaces()).toEqual(['yoyo']);
  });

  it('checks the keys', async () => {
    const { driver } = testDb;

    await expect(driver.renamePlugin(renamed, 'yoyo', 'other')).rejects.toThrow(
      'No plugin has the key "other"',
    );
    await expect(
      driver.renamePlugin(renamed, 'yo', 'bestReviews'),
    ).rejects.toThrow('has the key "yoyo" in the database');
    await expect(
      driver.renamePlugin([shop, reviews('yoyo', 'yoyo')], 'yo', 'yoyo'),
    ).rejects.toThrow('Nothing to rename');
  });
});

describe('removePlugin', () => {
  const packages = [shop, reviews('yoyo', 'yoyo')];

  it('drops only what the plugin has', async () => {
    await rows('insert into yoyo.reviews (id) values (7)');
    await rows('insert into shop.products (id, yoyo_top_id) values (1, 7)');

    expect(await testDb.driver.pluginContents(packages, 'yoyo')).toEqual({
      tables: ['yoyo.authors', 'yoyo.reviews'],
      columns: ['shop.products.yoyo_top_id'],
    });

    await testDb.driver.removePlugin(packages, 'yoyo');

    expect(await schemas()).toEqual(['shop']);
    expect(await rows('select * from shop.products')).toEqual([{ id: 1 }]);
    expect(await testDb.driver.findPackage('yoyo')).toBeUndefined();
  });

  it('lets the plugin be installed again', async () => {
    await testDb.driver.removePlugin(packages, 'yoyo');
    await testDb.driver.applyMigrations(packages);

    expect(await productColumns()).toEqual(['id', 'yoyo_top_id']);
  });

  it("changes nothing when something that isn't the plugin's uses it", async () => {
    await rows('create view shop.top as select yoyo_top_id from shop.products');
    await expect(testDb.driver.removePlugin(packages, 'yoyo')).rejects.toThrow(
      'depend on it',
    );

    await rows('drop view shop.top');
    await rows('create table yoyo.notes (id integer)');
    await expect(testDb.driver.removePlugin(packages, 'yoyo')).rejects.toThrow(
      'depend on it',
    );

    expect(await productConstraints()).toContain('yoyo_products_top_id_fkey');
    expect(await trackedNamespaces()).toEqual(['yoyo']);
  });

  it('needs the version of the plugin that the database has', async () => {
    const older = [shop, reviews('yoyo', 'yoyo', [])];

    await expect(testDb.driver.removePlugin(older, 'yoyo')).rejects.toThrow(
      '20261216000002_create_reviews',
    );
  });
});

describe('findPackage', () => {
  it('finds a package by its key in the app', async () => {
    expect(await testDb.driver.findPackage('yoyo')).toEqual({
      name: '@test/reviews',
      namespace: 'yoyo',
    });
    expect(await testDb.driver.findPackage('other')).toBeUndefined();
  });
});

describe('a table that the core renames', () => {
  const renameProducts = defineMigration({
    id: '20261216000004_rename_products',
    version: null,

    async up(ctx) {
      await ctx.renameTable('products', 'goods');
      await ctx.renameColumn('goods', 'id', 'number');
    },

    async down(ctx) {
      await ctx.renameColumn('goods', 'number', 'id');
      await ctx.renameTable('goods', 'products');
    },
  });

  /** Written for the old name: a column in the core's table, and a reference to it. */
  const addParent = defineMigration({
    id: '20261216000003_add_parent',
    version: null,
    core: '0.0.0',

    async up(ctx) {
      const products = ctx.coreTable('products');

      await products.addColumn({
        name: 'parent_id',
        type: { kind: 'integer' },
      });
      await products.addUnique({
        name: 'products_parent_id_key',
        columns: ['parent_id'],
      });
      await products.addForeignKey({
        name: 'products_parent_id_fkey',
        columns: ['parent_id'],
        references: { core: true, table: 'products', columns: ['id'] },
      });
    },

    down: (ctx) => ctx.coreTable('products').dropColumn('parent_id'),
  });

  /** Written for the new name. */
  const dropParentKey = defineMigration({
    id: '20261216000005_drop_parent_key',
    version: null,
    core: '0.0.0',

    async up(ctx) {
      await ctx.coreTable('goods').dropUnique('products_parent_id_key');
      await ctx.coreTable('goods').renameColumn('parent_id', 'base_id');
    },

    async down(ctx) {
      await ctx.coreTable('goods').renameColumn('base_id', 'parent_id');
      await ctx
        .coreTable('goods')
        .addUnique({ name: 'products_parent_id_key', columns: ['parent_id'] });
    },
  });

  const renamedShop = { ...shop, migrations: [createProducts, renameProducts] };

  const parents = (
    key: string,
    migrations = [addParent],
  ): PackageMigrations => ({
    ...reviews(key, key, migrations),
    name: '@test/parents',
  });

  const goods = () =>
    names(`select column_name as name from information_schema.columns
      where table_schema = 'shop' and table_name = 'goods' order by ordinal_position`);

  const goodsConstraints = () =>
    names(`select conname as name from pg_constraint
      where conrelid = 'shop.goods'::regclass and contype <> 'n' and conname not like 'yoyo%' order by conname`);

  it('keeps what the plugin added, and takes its later migrations', async () => {
    await testDb.driver.applyMigrations([shop, parents('kit')]);
    await rows('insert into shop.products (id, kit_parent_id) values (1, 1)');

    await testDb.driver.applyMigrations([
      renamedShop,
      parents('kit', [addParent, dropParentKey]),
    ]);

    expect(await rows('select number, kit_base_id from shop.goods')).toEqual([
      { number: 1, kit_base_id: 1 },
    ]);
    expect(await goodsConstraints()).toEqual([
      'kit_products_parent_id_fkey',
      'products_pkey',
    ]);
  });

  it('takes a plugin that is installed after the rename', async () => {
    await testDb.driver.applyMigrations([renamedShop]);
    await testDb.driver.applyMigrations([renamedShop, parents('kit')]);

    expect(await goods()).toContain('kit_parent_id');
    expect(await goodsConstraints()).toContain('kit_products_parent_id_fkey');

    // Only the plugin: the core's rename stays
    await testDb.driver.revertMigrations([renamedShop, parents('kit')]);

    expect(await goods()).toEqual(['number', 'yoyo_top_id']);
  });

  it('reverts the plugin and the rename together', async () => {
    const packages = [renamedShop, parents('kit', [addParent, dropParentKey])];

    await testDb.driver.applyMigrations(packages);
    await testDb.driver.revertMigrations(packages);

    expect(await productColumns()).toEqual(['id', 'yoyo_top_id']);
  });

  it('renames and removes a plugin', async () => {
    await testDb.driver.applyMigrations([shop, parents('kit')]);

    // The plugin isn't in the app when the core renames its table
    await testDb.driver.applyMigrations([renamedShop]);
    await testDb.driver.renamePlugin(
      [renamedShop, parents('set')],
      'kit',
      'set',
    );

    expect(await goods()).toContain('set_parent_id');
    expect(await goodsConstraints()).toContain('set_products_parent_id_key');

    const packages = [renamedShop, parents('set')];

    expect(await testDb.driver.pluginContents(packages, 'set')).toEqual({
      tables: [],
      columns: ['shop.goods.set_parent_id'],
    });

    await testDb.driver.removePlugin(packages, 'set');

    expect(await goods()).toEqual(['number', 'yoyo_top_id']);
  });
});

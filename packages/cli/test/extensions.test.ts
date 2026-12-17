import * as db from '@tradk/db';
import { describe, expect, it } from 'vitest';

import {
  alignCoreTables,
  checkCoreTablesExist,
} from '../src/lib/packageChanges.js';
import { diffSchemas } from '../src/lib/schemaDiff.js';
import { extensionsSchema, tablesSchema } from '../src/lib/tableSchema.js';

const {
  defineMigration,
  integer,
  replayMigrations,
  string,
  Table,
  TableExtension,
  uuid,
} = db;

function shopPackage() {
  class Products extends Table('products') {
    id = uuid().primaryKey();
    name = string().notNull().unique();
  }

  return { Products, core: { name: 'shop', tables: { Products } } };
}

/** The changes between `migrations` and the extensions, as `generate` writes them. */
async function changes(
  desired: db.Schema,
  migrations: db.Migration[] = [],
  renames?: any,
) {
  const current = await replayMigrations(migrations);

  alignCoreTables(db, current, desired);

  return diffSchemas(db, current, desired, renames).changes;
}

const addRating = defineMigration({
  id: '20261215000000_add_rating',
  version: null,
  up: (ctx) =>
    ctx
      .coreTable('products')
      .addColumn({ name: 'rating', type: { kind: 'integer' } }),
});

describe('extension columns in generate / diff', () => {
  it('adds the columns with their constraints, and nothing of the table itself', async () => {
    const { Products, core } = shopPackage();

    class ProductExt extends TableExtension(Products, 'reviews') {
      rating = integer().notNull().default(0);
      code = string().unique();
      similarId = uuid().references(() => Products);
    }

    const schema = extensionsSchema(
      db,
      { name: 'reviews', extensions: [ProductExt] },
      core,
    );
    const found = await changes(schema);

    expect(found.map((change) => change.description)).toEqual([
      'core/products: add column rating',
      'core/products: add column code',
      'core/products: add column similar_id',
      'core/products: add unique products_code_key',
      'core/products: add foreign key products_similar_id_fkey',
    ]);
    expect(found[0]!.up).toContain("ctx.coreTable('products').addColumn({");
    expect(found[0]!.down).toBe(
      "await ctx.coreTable('products').dropColumn('rating');",
    );
    expect(found[4]!.up).toContain(
      "references: { core: true, table: 'products'",
    );
  });

  it('finds nothing when the migrations match', async () => {
    const { Products, core } = shopPackage();

    class ProductExt extends TableExtension(Products, 'reviews') {
      rating = integer();
    }

    const schema = extensionsSchema(
      db,
      { name: 'reviews', extensions: [ProductExt] },
      core,
    );

    expect(await changes(schema, [addRating])).toEqual([]);
  });

  it('drops the columns when the extension is removed, not the table', async () => {
    const found = await changes(new Map(), [addRating]);

    expect(found.map((change) => change.up)).toEqual([
      "await ctx.coreTable('products').dropColumn('rating');",
    ]);
    expect(found[0]!.breaking).toBe(true);
  });

  it('renames a column', async () => {
    const { Products, core } = shopPackage();

    class ProductExt extends TableExtension(Products, 'reviews') {
      average = integer();
    }

    const schema = extensionsSchema(
      db,
      { name: 'reviews', extensions: [ProductExt] },
      core,
    );

    const renames = {
      tables: [],
      columns: [{ table: 'core/products', from: 'rating', to: 'average' }],
    };

    const found = await changes(schema, [addRating], renames);

    expect(found.map((change) => change.up)).toEqual([
      "await ctx.coreTable('products').renameColumn('rating', 'average');",
    ]);
  });

  it("leaves plugins' columns out of the core's own schema", () => {
    const { Products } = shopPackage();
    const schema = tablesSchema(db, [Products]);

    expect(
      schema.get('products')!.columns.map((column) => column.name),
    ).toEqual(['id', 'name']);
  });

  it('follows a table that the core renamed', async () => {
    class Goods extends Table('goods') {
      id = uuid().primaryKey();
    }

    class GoodsExt extends TableExtension(Goods, 'reviews') {
      rating = integer().unique();
    }

    const renameProducts = defineMigration({
      id: '20261216000000_rename_products',
      version: '2.0.0',
      up: (ctx) => ctx.renameTable('products', 'goods'),
    });

    const addUniqueRating = defineMigration({
      id: '20261215000000_add_rating',
      version: null,
      core: '1.0.0',

      async up(ctx) {
        await addRating.up(ctx);
        await ctx
          .coreTable('products')
          .addUnique({ name: 'products_rating_key', columns: ['rating'] });
      },
    });

    const current = await db.replayPlugin(
      { name: '@test/shop', version: '2.0.0', migrations: [renameProducts] },
      {
        name: '@test/reviews',
        version: '1.0.0',
        migrations: [addUniqueRating],
      },
    );

    const core = { name: 'shop', tables: { Goods } };
    const desired = extensionsSchema(
      db,
      { name: 'reviews', extensions: [GoodsExt] },
      core,
    );

    alignCoreTables(db, current, desired);

    expect(
      diffSchemas(db, current, desired).changes.map((change) => change.up),
    ).toEqual([
      "await ctx.coreTable('goods').renameConstraint('products_rating_key', 'goods_rating_key');",
    ]);
  });

  it('fails when the core has no migration for its renamed table', async () => {
    class Goods extends Table('goods') {
      id = uuid().primaryKey();
    }

    const current = await replayMigrations([addRating]);

    expect(() =>
      checkCoreTablesExist(db, current, { tables: { Goods } }),
    ).toThrow(
      `columns in the core's table "products", which the core doesn't have anymore`,
    );
    expect(() =>
      checkCoreTablesExist(db, current, shopPackage().core),
    ).not.toThrow();
  });
});

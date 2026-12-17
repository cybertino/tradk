import { describe, expect, it } from 'vitest';

import {
  defineMigration,
  replayMigrations,
  type Migration,
  type MigrationContext,
} from '../src/index.js';
import { checkCoreTableChanges } from '../src/migrations/plugins.js';

function migration(up: (ctx: MigrationContext) => Promise<void>) {
  return defineMigration({ id: '20261215000000_test', version: null, up });
}

function reviews(migrations: Migration[]) {
  return { name: '@test/reviews', version: '0.0.0', migrations };
}

describe('checkCoreTableChanges()', () => {
  const check = (up: (ctx: MigrationContext) => Promise<void>) =>
    checkCoreTableChanges(undefined, reviews([migration(up)]));

  it('accepts changes to what the plugin added', async () => {
    await check(async (ctx) => {
      const table = ctx.coreTable('products');

      await table.addColumn({ name: 'code', type: { kind: 'string' } });
      await table.addUnique({ name: 'code_key', columns: ['code'] });
      await table.dropUnique('code_key');
    });
  });

  it("fails on the core's constraints, and constraints on their columns", async () => {
    await expect(
      check((ctx) => ctx.coreTable('products').dropUnique('products_name_key')),
    ).rejects.toThrow(
      '@test/reviews/20261215000000_test: "core/products" has no unique constraint',
    );

    await expect(
      check((ctx) =>
        ctx.coreTable('products').addUnique({ name: 'key', columns: ['name'] }),
      ),
    ).rejects.toThrow('didn\'t add "name"');
  });

  it('checks down() too', async () => {
    const broken = defineMigration({
      id: '20261215000000_test',
      version: null,
      up() {},
      down: (ctx) => ctx.coreTable('products').dropColumn('name'),
    });

    await expect(
      checkCoreTableChanges(undefined, reviews([broken])),
    ).rejects.toThrow('didn\'t add "name"');
  });
});

describe("replayMigrations() with the core's table", () => {
  it('keeps what the plugin added, apart from its own table of the same name', async () => {
    const schema = await replayMigrations([
      migration(async (ctx) => {
        await ctx.createTable('products', {
          columns: [{ name: 'id', type: { kind: 'uuid' } }],
        });
        await ctx
          .coreTable('products')
          .addColumn({ name: 'rating', type: { kind: 'integer' } });
      }),
    ]);

    expect([...schema.keys()]).toEqual(['products', 'core/products']);
    expect(schema.get('core/products')).toMatchObject({
      coreTable: 'products',
      columns: [{ name: 'rating' }],
    });
  });

  it('renames and drops the columns it added', async () => {
    const schema = await replayMigrations([
      migration(async (ctx) => {
        await ctx
          .coreTable('products')
          .addColumn({ name: 'rating', type: { kind: 'integer' } });
        await ctx
          .coreTable('products')
          .addColumn({ name: 'note', type: { kind: 'string' } });
        await ctx.coreTable('products').renameColumn('rating', 'average');
        await ctx.coreTable('products').dropColumn('note');
      }),
    ]);

    expect(
      schema.get('core/products')!.columns.map((column) => column.name),
    ).toEqual(['average']);
  });

  it("fails on a column it didn't add", async () => {
    const drop = migration((ctx) =>
      ctx.coreTable('products').dropColumn('name'),
    );

    await expect(replayMigrations([drop])).rejects.toThrow(
      'didn\'t add "name" to "core/products"',
    );
  });
});

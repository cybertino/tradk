import {
  ConstraintError,
  defineMigration,
  eq,
  integer,
  string,
  Table,
  unique,
  type DbContext,
} from '@tradk/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDb, type TestDb } from './helpers/testDb.js';

class Facets extends Table('facets') {
  id = integer().primaryKey();
}

class FacetValues extends Table('facet_values') {
  id = integer().primaryKey();
  facetId = integer()
    .notNull()
    .references(() => Facets);
  code = string().notNull();

  protected constraints() {
    return [unique([this.facetId, this.code])];
  }
}

const createTables = defineMigration({
  id: '20261217000000_create_tables',
  version: null,

  async up(ctx) {
    await ctx.createTable('facets', {
      columns: [{ name: 'id', type: { kind: 'integer' }, notNull: true }],
      primaryKey: { name: 'facets_pkey', columns: ['id'] },
    });

    await ctx.createTable('facet_values', {
      columns: [
        { name: 'id', type: { kind: 'integer' }, notNull: true },
        { name: 'facet_id', type: { kind: 'integer' }, notNull: true },
        { name: 'code', type: { kind: 'string' }, notNull: true },
      ],
      primaryKey: { name: 'facet_values_pkey', columns: ['id'] },
      unique: [
        {
          name: 'facet_values_facet_id_code_key',
          columns: ['facet_id', 'code'],
        },
      ],
    });

    await ctx.addForeignKey('facet_values', {
      name: 'facet_values_facet_id_fkey',
      columns: ['facet_id'],
      references: { table: 'facets', columns: ['id'] },
    });
  },
});

let testDb: TestDb;
let db: DbContext;

beforeAll(async () => {
  testDb = await createTestDb([
    {
      namespace: 'shop',
      tables: [Facets, FacetValues],
      migrations: [createTables],
    },
  ]);
  db = testDb.db;

  await db.insert(Facets).values([{ id: 1 }, { id: 2 }]);
  await db.insert(FacetValues).values([
    { id: 1, facetId: 1, code: 'red' },
    { id: 2, facetId: 1, code: 'a)=(b' },
  ]);
});

afterAll(async () => {
  await testDb?.drop();
});

async function errorOf(query: PromiseLike<unknown>): Promise<unknown> {
  return query.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe('ConstraintError', () => {
  it('names the fields whose values are taken', async () => {
    const taken = {
      kind: 'taken',
      table: 'facet_values',
      fields: ['facetId', 'code'],
    };

    const inserted = await errorOf(
      db.insert(FacetValues).values({ id: 3, facetId: 1, code: 'red' }),
    );
    const updated = await errorOf(
      db
        .update(FacetValues)
        .set({ code: 'a)=(b' })
        .where((v) => eq(v.id, 1)),
    );

    expect(inserted).toBeInstanceOf(ConstraintError);
    expect(inserted).toMatchObject({ ...taken, cause: { code: '23505' } });
    expect(updated).toMatchObject(taken);
  });

  it('names the row that is missing', async () => {
    const missing = {
      kind: 'missing',
      table: 'facets',
      fields: ['facetId'],
      value: '9',
    };

    expect(
      await errorOf(
        db.insert(FacetValues).values({ id: 3, facetId: 9, code: 'blue' }),
      ),
    ).toMatchObject(missing);
    expect(
      await errorOf(
        db.upsert(FacetValues).values({ id: 1, facetId: 9, code: 'red' }),
      ),
    ).toMatchObject(missing);
  });

  it('tells when others refer to the row', async () => {
    const inUse = { kind: 'in_use', table: 'facets', fields: [] };

    expect(
      await errorOf(db.delete(Facets).where((f) => eq(f.id, 1))),
    ).toMatchObject(inUse);
    expect(
      await errorOf(
        db
          .update(Facets)
          .set({ id: 5 })
          .where((f) => eq(f.id, 1)),
      ),
    ).toMatchObject(inUse);
  });

  it('leaves other errors as they are', async () => {
    const error = await errorOf(
      db.insert(Facets).values({ id: 3_000_000_000 }),
    );

    expect(error).not.toBeInstanceOf(ConstraintError);
    expect(error).toMatchObject({ code: '22003' });
  });
});

describe('forUpdate', () => {
  it('waits for others to change the row, and then gets it changed', async () => {
    const value = (tx: DbContext) =>
      tx
        .query(FacetValues)
        .where((v) => eq(v.id, 1))
        .forUpdate()
        .first();

    let waiting: Promise<{ code: string } | undefined>;

    await db.transaction(async (tx) => {
      await value(tx);

      waiting = db.transaction(value);

      await new Promise((resolve) => setTimeout(resolve, 50));
      await tx
        .update(FacetValues)
        .set({ code: 'green' })
        .where((v) => eq(v.id, 1));
    });

    expect((await waiting!)!.code).toBe('green');
  });

  it("doesn't keep others from referring to the row", async () => {
    await db.transaction(async (tx) => {
      await tx
        .query(Facets)
        .where((f) => eq(f.id, 2))
        .forUpdate();

      // In another transaction, which would wait for this one
      await db.insert(FacetValues).values({ id: 4, facetId: 2, code: 'blue' });
    });
  });
});

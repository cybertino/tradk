import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  and,
  eq,
  gt,
  inArray,
  sql,
  type DbContext,
  type NewRowOf,
} from '@tradk/db';

import { createTestDb, type TestDb } from './helpers/testDb.js';
import { Products, Reviews, shop } from './fixtures/shop.js';

let testDb: TestDb;
let db: DbContext;

beforeAll(async () => {
  testDb = await createTestDb([shop]);
  db = testDb.db;
});

afterAll(async () => {
  await testDb?.drop();
});

async function insertProduct(values: Partial<NewRowOf<typeof Products>> = {}) {
  const [product] = await db
    .insert(Products)
    .values({ name: 'Mug', price: 9.5, ...values })
    .returning()
    .execute();

  return product!;
}

describe('insert', () => {
  it('returns the row with database defaults', async () => {
    const product = await insertProduct();

    expect(product.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(product.stock).toBe(0);
    expect(product.active).toBe(true);
    expect(product.createdAt).toBeInstanceOf(Date);
  });

  it('returns only the picked fields', async () => {
    const [row] = await db
      .insert(Products)
      .values({ name: 'Plate', price: 4 })
      .returning((p) => ({ id: p.id, name: p.name }))
      .execute();

    expect(Object.keys(row!).sort()).toEqual(['id', 'name']);
    expect(row!.name).toBe('Plate');
  });
});

describe('values', () => {
  it('reads decimal as a number', async () => {
    const product = await insertProduct({ price: 12.34 });
    const read = await db
      .query(Products)
      .where((p) => eq(p.id, product.id))
      .first();

    expect(read!.price).toBe(12.34);
  });

  it('keeps date as YYYY-MM-DD', async () => {
    const product = await insertProduct({ releasedOn: '2026-03-01' });
    const read = await db
      .query(Products)
      .where((p) => eq(p.id, product.id))
      .first();

    expect(read!.releasedOn).toBe('2026-03-01');
  });

  it('round-trips json, arrays included', async () => {
    const attributes = { colors: ['blue', 'red'], size: { cm: 10 } };
    const product = await insertProduct({ attributes });
    const read = await db
      .query(Products)
      .where((p) => eq(p.id, product.id))
      .first();

    expect(read!.attributes).toEqual(attributes);
  });
});

describe('query', () => {
  it('filters, orders and limits', async () => {
    const tag = `filter-${Date.now()}`;

    await insertProduct({ name: `${tag}-a`, stock: 5 });
    await insertProduct({ name: `${tag}-b`, stock: 1 });
    await insertProduct({ name: `${tag}-c`, stock: 9 });

    const rows = await db
      .query(Products)
      .where((p) => sql`${p.name} like ${`${tag}%`}`)
      .where((p) => gt(p.stock, 2))
      .orderBy((p) => p.stock, 'desc')
      .limit(1)
      .execute();

    expect(rows.map((row) => row.name)).toEqual([`${tag}-c`]);
  });

  it('joins another table', async () => {
    const product = await insertProduct({ name: 'Joined' });

    await db
      .insert(Reviews)
      .values({ productId: product.id, rating: 4 })
      .execute();

    const rows = await db
      .query(Reviews)
      .join(Products, (r, p) => eq(r.productId, p.id))
      .where((r) => eq(r.productId, product.id))
      .select((r, p) => ({ rating: r.rating, productName: p.name }))
      .execute();

    expect(rows).toEqual([{ rating: 4, productName: 'Joined' }]);
  });

  it('selects SQL next to columns', async () => {
    const product = await insertProduct({ name: 'Counted' });

    await db.insert(Reviews).values([
      { productId: product.id, rating: 4 },
      { productId: product.id, rating: 5 },
    ]);

    const rows = await db
      .query(Reviews)
      .where((r) => eq(r.productId, product.id))
      .groupBy((r) => r.productId)
      .select((r) => ({
        productId: r.productId,
        count: sql<number>`cast(count(*) as integer)`,
        highest: sql<number>`max(${r.rating})`,
      }));

    expect(rows).toEqual([{ productId: product.id, count: 2, highest: 5 }]);
  });

  it('filters by what another query finds', async () => {
    const good = await insertProduct({ name: 'Good' });
    const bad = await insertProduct({ name: 'Bad' });

    await db.insert(Reviews).values([
      { productId: good.id, rating: 5 },
      { productId: bad.id, rating: 1 },
    ]);

    const reviewed = db
      .query(Reviews)
      .join(Products, (r, p) => eq(r.productId, p.id))
      .where((r, p) => and(gt(r.rating, 4), inArray(p.id, [good.id, bad.id])));

    expect(
      await db
        .query(Products)
        .where((p) =>
          inArray(
            p.id,
            reviewed.select((r) => ({ id: r.productId })),
          ),
        )
        .select((p) => ({ name: p.name })),
    ).toEqual([{ name: 'Good' }]);

    const twoFields = db
      .query(Products)
      .select((p) => ({ id: p.id, other: p.id }));

    expect(() =>
      db
        .query(Products)
        .where((p) => inArray(p.id, twoFields))
        .toSQL(),
    ).toThrow(/exactly one field/);
  });
});

describe('update', () => {
  it('updates matching rows and returns them', async () => {
    const product = await insertProduct({ stock: 1 });

    const [updated] = await db
      .update(Products)
      .set({ stock: 7 })
      .where((p) => eq(p.id, product.id))
      .returning()
      .execute();

    expect(updated!.stock).toBe(7);
  });
});

describe('delete', () => {
  it('deletes matching rows only, and returns them', async () => {
    const product = await insertProduct({ name: 'Deleted' });
    const other = await insertProduct({ name: 'Kept' });

    const deleted = await db
      .delete(Products)
      .where((p) => eq(p.id, product.id))
      .returning((p) => ({ name: p.name, price: p.price }));

    expect(deleted).toEqual([{ name: 'Deleted', price: 9.5 }]);
    expect(await db.query(Products).where((p) => eq(p.id, product.id))).toEqual(
      [],
    );
    expect(
      await db.query(Products).where((p) => eq(p.id, other.id)),
    ).toHaveLength(1);
  });

  it('resolves to nothing without returning()', async () => {
    const product = await insertProduct();

    expect(
      await db.delete(Products).where((p) => eq(p.id, product.id)),
    ).toBeUndefined();
  });

  it("can't run without a condition", () => {
    // @ts-expect-error where() comes first
    expect(db.delete(Products).execute).toBeUndefined();
  });
});

describe('transaction', () => {
  it('rolls back when the function throws', async () => {
    const name = `rollback-${Date.now()}`;

    await expect(
      db.transaction(async (tx) => {
        await tx.insert(Products).values({ name, price: 1 }).execute();

        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');

    const rows = await db
      .query(Products)
      .where((p) => eq(p.name, name))
      .execute();

    expect(rows).toEqual([]);
  });

  it('commits when the function returns', async () => {
    const name = `commit-${Date.now()}`;

    await db.transaction(async (tx) => {
      await tx.insert(Products).values({ name, price: 1 }).execute();
    });

    const rows = await db
      .query(Products)
      .where((p) => eq(p.name, name))
      .execute();

    expect(rows).toHaveLength(1);
  });
});

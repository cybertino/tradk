import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, type DbContext, type NewRowOf } from '@tradk/db';

import { createTestDb, type TestDb } from './helpers/testDb.js';
import { Categories, Products, Reviews, shop } from './fixtures/shop.js';

let testDb: TestDb;
let db: DbContext;

beforeAll(async () => {
  testDb = await createTestDb([shop]);
  db = testDb.db;
});

afterAll(async () => {
  await testDb?.drop();
});

async function insertCategory(name: string, parentId: string | null = null) {
  const [category] = await db
    .insert(Categories)
    .values({ name, parentId })
    .returning()
    .execute();

  return category!;
}

async function insertProduct(values: Partial<NewRowOf<typeof Products>> = {}) {
  const [product] = await db
    .insert(Products)
    .values({ name: 'Mug', price: 9.5, ...values })
    .returning()
    .execute();

  return product!;
}

async function insertReview(productId: string, rating = 5) {
  const [review] = await db
    .insert(Reviews)
    .values({ productId, rating })
    .returning()
    .execute();

  return review!;
}

describe('.with() for one()', () => {
  it('loads the related row, with its values decoded', async () => {
    const product = await insertProduct({
      price: 12.34,
      releasedOn: '2026-03-01',
      attributes: { colors: ['blue'] },
    });
    const review = await insertReview(product.id);

    const read = await db
      .query(Reviews)
      .where((r) => eq(r.id, review.id))
      .with({ product: true })
      .first();

    expect(read!.rating).toBe(5);
    expect(read!.product).toEqual({ ...product, categoryId: null });
    expect(read!.product.price).toBe(12.34);
    expect(read!.product.releasedOn).toBe('2026-03-01');
    expect(read!.product.createdAt).toBeInstanceOf(Date);
    expect(read!.product.createdAt.getTime()).toBe(product.createdAt.getTime());
  });

  it('gives null when a nullable relation has no row', async () => {
    const product = await insertProduct();

    const read = await db
      .query(Products)
      .where((p) => eq(p.id, product.id))
      .with({ category: true })
      .first();

    expect(read!.category).toBeNull();
  });

  it('loads nested relations, including a self-reference', async () => {
    const kitchen = await insertCategory('Kitchen');
    const cups = await insertCategory('Cups', kitchen.id);
    const product = await insertProduct({ categoryId: cups.id });
    const review = await insertReview(product.id);

    const read = await db
      .query(Reviews)
      .where((r) => eq(r.id, review.id))
      .with({ product: { with: { category: { with: { parent: true } } } } })
      .first();

    expect(read!.product.category).toEqual({
      ...cups,
      parent: { ...kitchen },
    });
    expect(read!.product.category!.parent!.parentId).toBeNull();
  });

  it('loads relations for every row of a list', async () => {
    const a = await insertProduct({ name: 'List A' });
    const b = await insertProduct({ name: 'List B' });

    await insertReview(a.id, 1);
    await insertReview(b.id, 2);

    const rows = await db
      .query(Reviews)
      .with({ product: true })
      .orderBy((r) => r.rating)
      .execute();

    const names = rows
      .filter((row) => row.product.name.startsWith('List '))
      .map((row) => [row.rating, row.product.name]);

    expect(names).toEqual([
      [1, 'List A'],
      [2, 'List B'],
    ]);
  });

  it('merges several .with() calls', async () => {
    const category = await insertCategory('Merged');
    const product = await insertProduct({ categoryId: category.id });
    const review = await insertReview(product.id);

    const read = await db
      .query(Reviews)
      .where((r) => eq(r.id, review.id))
      .with({ product: { with: { category: true } } })
      .with({ product: true })
      .first();

    expect(read!.product.category!.name).toBe('Merged');
  });

  it('builds one query with a correlated subquery per relation', async () => {
    const { sql } = db
      .query(Reviews)
      .with({ product: { with: { category: true } } })
      .toSQL();

    expect(sql).toContain('from "shop"."products" as "product__1"');
    expect(sql).toContain('"product__1"."id" = "reviews"."product_id"');
    expect(sql).toContain('"category__2"."id" = "product__1"."category_id"');
  });
});

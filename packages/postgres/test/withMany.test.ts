import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, type DbContext } from '@tradk/db';

import { createTestDb, type TestDb } from './helpers/testDb.js';
import {
  Categories,
  ProductTags,
  Products,
  Reviews,
  Tags,
  shop,
} from './fixtures/shop.js';

let testDb: TestDb;
let db: DbContext;

beforeAll(async () => {
  testDb = await createTestDb([shop]);
  db = testDb.db;
});

afterAll(async () => {
  await testDb?.drop();
});

async function insertProduct(name = 'Mug') {
  const [product] = await db
    .insert(Products)
    .values({ name, price: 9.5 })
    .returning()
    .execute();

  return product!;
}

async function insertCategory(name: string, parentId: string | null = null) {
  const [category] = await db
    .insert(Categories)
    .values({ name, parentId })
    .returning()
    .execute();

  return category!;
}

async function insertTag(name: string) {
  const [tag] = await db.insert(Tags).values({ name }).returning().execute();

  return tag!;
}

function productQuery(id: string) {
  return db.query(Products).where((p) => eq(p.id, id));
}

describe('.with() for many()', () => {
  it('loads rows through inverseOf, as an array', async () => {
    const product = await insertProduct();

    await db
      .insert(Reviews)
      .values([
        { productId: product.id, rating: 4 },
        { productId: product.id, rating: 2 },
      ])
      .execute();

    const read = await productQuery(product.id).with({ reviews: true }).first();

    expect(read!.reviews.map((review) => review.rating).sort()).toEqual([2, 4]);
    expect(read!.reviews[0]!.productId).toBe(product.id);
  });

  it('gives an empty array when there are no rows', async () => {
    const product = await insertProduct();

    const read = await productQuery(product.id)
      .with({ reviews: true, tags: true })
      .first();

    expect(read!.reviews).toEqual([]);
    expect(read!.tags).toEqual([]);
  });

  it('loads rows through an explicit join', async () => {
    const category = await insertCategory('Explicit');
    const a = await insertProduct('A');
    const b = await insertProduct('B');

    await db
      .update(Products)
      .set({ categoryId: category.id })
      .where((p) => eq(p.id, a.id))
      .execute();
    await db
      .update(Products)
      .set({ categoryId: category.id })
      .where((p) => eq(p.id, b.id))
      .execute();

    const read = await db
      .query(Categories)
      .where((c) => eq(c.id, category.id))
      .with({ products: true })
      .first();

    expect(read!.products.map((product) => product.id).sort()).toEqual(
      [a.id, b.id].sort(),
    );
  });

  it('loads a self-referencing many() through inverseOf', async () => {
    const root = await insertCategory('Root');
    const a = await insertCategory('A', root.id);
    const b = await insertCategory('B', root.id);

    const read = await db
      .query(Categories)
      .where((c) => eq(c.id, root.id))
      .with({ children: true })
      .first();

    expect(read!.children.map((child) => child.id).sort()).toEqual(
      [a.id, b.id].sort(),
    );
  });

  it('loads many-to-many rows through a join table', async () => {
    const product = await insertProduct();
    const other = await insertProduct('Other');
    const blue = await insertTag('blue');
    const sale = await insertTag('sale');

    await db
      .insert(ProductTags)
      .values([
        { productId: product.id, tagId: blue.id },
        { productId: product.id, tagId: sale.id },
        { productId: other.id, tagId: blue.id },
      ])
      .execute();

    const read = await productQuery(product.id).with({ tags: true }).first();

    expect(read!.tags.map((tag) => tag.name).sort()).toEqual(['blue', 'sale']);
    expect(Object.keys(read!.tags[0]!).sort()).toEqual(['id', 'name']);
  });

  it('nests many() inside one() and one() inside many()', async () => {
    const category = await insertCategory('Nested');
    const product = await insertProduct('Nested product');

    await db
      .update(Products)
      .set({ categoryId: category.id })
      .where((p) => eq(p.id, product.id))
      .execute();
    await db
      .insert(Reviews)
      .values({ productId: product.id, rating: 3 })
      .execute();

    const read = await productQuery(product.id)
      .with({
        category: { with: { children: true } },
        reviews: { with: { product: { with: { category: true } } } },
      })
      .first();

    expect(read!.category!.children).toEqual([]);
    expect(read!.reviews[0]!.product.category!.name).toBe('Nested');
  });

  it('orders many() rows by primary key', async () => {
    const product = await insertProduct();
    const tags = await Promise.all(['x', 'y', 'z'].map(insertTag));

    await db
      .insert(ProductTags)
      .values(tags.map((tag) => ({ productId: product.id, tagId: tag.id })))
      .execute();

    const read = await productQuery(product.id).with({ tags: true }).first();
    const ids = read!.tags.map((tag) => tag.id);

    expect(ids).toEqual([...ids].sort());
  });
});

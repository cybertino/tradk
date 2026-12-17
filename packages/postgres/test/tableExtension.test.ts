import {
  afterAll,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  it,
} from 'vitest';
import {
  defineMigration,
  eq,
  type DbContext,
  type NewRowOf,
  type RowOf,
} from '@tradk/db';

import {
  createTestDb,
  toPackageMigrations,
  type TestDb,
} from './helpers/testDb.js';
import {
  AllProducts,
  ProductRatings,
  RatedProducts,
  ratings,
  sorting,
  Votes,
} from './fixtures/extensions.js';
import { Reviews, shop } from './fixtures/shop.js';

let testDb: TestDb;
let db: DbContext;

beforeAll(async () => {
  testDb = await createTestDb([shop, ratings, sorting]);
  db = testDb.db;
});

afterAll(async () => {
  await testDb?.drop();
});

async function insertProduct(
  values: Partial<NewRowOf<typeof AllProducts>> = {},
) {
  const [product] = await db
    .insert(AllProducts)
    .values({ name: 'Mug', price: 9.5, ...values })
    .returning();

  return product!;
}

describe('a table extended by other packages', () => {
  it("returns their columns, also when the insert doesn't set them", async () => {
    const created = await insertProduct();
    const [read] = await db
      .query(AllProducts)
      .where((p) => eq(p.id, created.id));

    expect(created).toMatchObject({
      ratings: { average: 0, ratedAt: null },
      sort: { order: null, groupId: null },
    });
    expect(read).toEqual(created);

    expectTypeOf(read!.ratings.average).toEqualTypeOf<number>();
    expectTypeOf(read!.sort.order).toEqualTypeOf<number | null>();
    expectTypeOf(created).toEqualTypeOf<RowOf<typeof AllProducts>>();
  });

  it('inserts and updates their columns, converting values', async () => {
    const ratedAt = new Date('2026-12-15T10:00:00Z');
    const created = await insertProduct({ ratings: { average: 4, ratedAt } });

    const [updated] = await db
      .update(AllProducts)
      .set({ ratings: { average: 5 }, sort: { order: 7 } })
      .where((p) => eq(p.id, created.id))
      .returning();

    // `ratedAt` wasn't given, so it stays
    expect(updated).toMatchObject({
      ratings: { average: 5, ratedAt },
      sort: { order: 7 },
    });
  });

  it('upserts their columns, updating only the given ones', async () => {
    const ratedAt = new Date('2026-12-15T10:00:00Z');
    const { id } = await insertProduct({ ratings: { average: 4, ratedAt } });

    const [upserted] = await db
      .upsert(AllProducts)
      .values({ id, name: 'Cup', price: 9.5, ratings: { average: 2 } })
      .returning();

    expect(upserted).toMatchObject({
      id,
      name: 'Cup',
      ratings: { average: 2, ratedAt },
    });
  });

  it('selects a whole group in a join', async () => {
    const product = await insertProduct();

    const [row] = await db
      .query(AllProducts)
      .leftJoin(Reviews, (p, r) => eq(r.productId, p.id))
      .where((p) => eq(p.id, product.id))
      .select((p, r) => ({ ratings: p.ratings, review: r.id }));

    expect(row).toEqual({
      ratings: { average: 0, ratedAt: null },
      review: null,
    });
  });

  it('rejects columns they do not have', async () => {
    const unknown = { name: 'Mug', price: 1, ratings: { total: 1 } } as any;
    const notAnObject = { name: 'Mug', price: 1, ratings: 5 } as any;

    expect(() => db.insert(AllProducts).values(unknown).toSQL()).toThrow(
      'no column "ratings.total"',
    );
    expect(() => db.insert(AllProducts).values(notAnObject).toSQL()).toThrow(
      '"ratings" must be an object',
    );
  });

  it('filters, sorts and selects by their columns', async () => {
    await insertProduct({
      name: 'Second',
      ratings: { average: 99 },
      sort: { order: 2 },
    });
    await insertProduct({
      name: 'First',
      ratings: { average: 99 },
      sort: { order: 1 },
    });

    const rows = await db
      .query(AllProducts)
      .where((p) => eq(p.ratings.average, 99))
      .orderBy((p) => p.sort.order)
      .select((p) => ({ name: p.name, order: p.sort.order }));

    expect(rows).toEqual([
      { name: 'First', order: 1 },
      { name: 'Second', order: 2 },
    ]);
  });
});

describe("a package's extension in queries", () => {
  it("reads the table with the package's own columns only", async () => {
    const { id } = await insertProduct({
      ratings: { average: 3 },
      sort: { order: 1 },
    });
    const [product] = await db.query(ProductRatings).where((p) => eq(p.id, id));

    expect(product).toMatchObject({
      id,
      name: 'Mug',
      ratings: { average: 3, ratedAt: null },
    });
    expect(product).not.toHaveProperty('sort');

    expectTypeOf(product!.ratings.average).toEqualTypeOf<number>();
    expectTypeOf(product!.name).toEqualTypeOf<string>();
    expectTypeOf(product!).not.toHaveProperty('sort');
    expectTypeOf(product!).toEqualTypeOf<RowOf<typeof ProductRatings>>();
  });

  it('inserts, updates and upserts', async () => {
    const [created] = await db
      .insert(ProductRatings)
      .values({ name: 'Plate', price: 4, ratings: { average: 1 } })
      .returning();

    const [updated] = await db
      .update(ProductRatings)
      .set({ ratings: { average: 2 } })
      .where((p) => eq(p.ratings.average, 1))
      .returning((p) => ({ id: p.id, average: p.ratings.average }));

    const [upserted] = await db
      .upsert(ProductRatings)
      .values({
        id: created!.id,
        name: 'Plate',
        price: 4,
        ratings: { average: 6 },
      })
      .returning();

    expect(updated).toEqual({ id: created!.id, average: 2 });
    expect(upserted).toEqual({
      ...created,
      ratings: { average: 6, ratedAt: null },
    });
  });

  it("joins, also with the table itself, and loads the table's relations", async () => {
    const { id } = await insertProduct({ ratings: { average: 7 } });

    await db.insert(Reviews).values({ productId: id, rating: 5 });

    const joined = await db
      .query(AllProducts)
      .join(ProductRatings, (p, own) => eq(p.id, own.id))
      .where((p) => eq(p.id, id))
      .select((p, own) => ({ name: p.name, average: own.ratings.average }));

    const [product] = await db
      .query(ProductRatings)
      .where((p) => eq(p.id, id))
      .with({ reviews: true });

    expect(joined).toEqual([{ name: 'Mug', average: 7 }]);
    expect(product!.reviews.map((review) => review.rating)).toEqual([5]);
  });
});

describe("relations to a package's extension", () => {
  it("load the target with the package's own columns, converting values", async () => {
    const ratedAt = new Date('2026-12-15T10:00:00Z');
    const { id } = await insertProduct({
      ratings: { average: 3, ratedAt },
      sort: { order: 1 },
    });

    await db.insert(Votes).values({ productId: id, stars: 4 });
    await db.insert(Reviews).values({ productId: id, rating: 5 });

    const [vote] = await db
      .query(Votes)
      .where((v) => eq(v.productId, id))
      .with({ product: { with: { reviews: true } } });

    expect(vote!.product).toMatchObject({
      id,
      ratings: { average: 3, ratedAt },
    });
    expect(vote!.product).not.toHaveProperty('sort');
    expect(vote!.product.reviews).toHaveLength(1);

    expectTypeOf(vote!.product.ratings.average).toEqualTypeOf<number>();
    expectTypeOf(vote!.product.reviews[0]!.rating).toEqualTypeOf<number>();
    expectTypeOf(vote!.product).not.toHaveProperty('sort');
  });

  it('join on a column of the extension', async () => {
    const { id } = await insertProduct({
      name: 'Rated 41',
      ratings: { average: 41 },
    });

    await db.insert(Votes).values({ productId: id, stars: 41 });

    const [vote] = await db
      .query(Votes)
      .where((v) => eq(v.productId, id))
      .with({ productsWithAverage: true });

    expect(vote!.productsWithAverage.map((product) => product.name)).toEqual([
      'Rated 41',
    ]);
  });

  it('can be used for the inverse relation', async () => {
    const { id } = await insertProduct();

    await db.insert(Votes).values({ productId: id, stars: 2 });

    const [product] = await db
      .query(RatedProducts)
      .where((p) => eq(p.id, id))
      .with({ votes: true });

    expect(product!.votes.map((vote) => vote.stars)).toEqual([2]);
    expectTypeOf(product!.ratings.average).toEqualTypeOf<number>();
  });
});

describe("migrations of the core's table", () => {
  it("can't touch columns the package didn't add", async () => {
    const dropName = defineMigration({
      id: '20261216000000_drop_name',
      version: null,
      core: '0.0.0',
      up: (ctx) => ctx.coreTable('products').dropColumn('name'),
    });

    const broken = {
      ...ratings,
      migrations: [...ratings.migrations, dropName],
    };

    await expect(
      testDb.driver.planMigrations(
        [shop, broken, sorting].map(toPackageMigrations),
      ),
    ).rejects.toThrow('didn\'t add "name" to "core/products"');
  });

  it('add the columns, and drop them when reverted', async () => {
    const other = await createTestDb([shop]);
    const packages = [shop, ratings].map(toPackageMigrations);

    await other.driver.applyMigrations(packages);

    const [reverted] = await other.driver.revertMigrations(packages);

    expect(reverted!.statements.map((statement) => statement.sql)).toEqual([
      'alter table "shop"."products" drop column "ratings_rated_at"',
      'alter table "shop"."products" drop column "ratings_average"',
    ]);

    await other.drop();
  });
});

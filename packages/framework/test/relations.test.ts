import {
  date,
  defineMigration,
  eq,
  integer,
  many,
  one,
  primaryKey,
  string,
  Table,
  TableExtension,
  type MigrationColumn,
} from '@tradk/db';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import {
  createTradk,
  defineCore,
  definePlugin,
  type Tradk,
} from '../src/index.js';
import { testMigrations } from './fixtures/migrations.js';

// ---------------------------------------------------------------------------
// The core
// ---------------------------------------------------------------------------

class Orders extends Table('orders') {
  id = integer().primaryKey();
  /** The order this one replaces. */
  previousId = integer().references(() => Orders);

  previous = one(() => Orders, this.previousId);
  lines = many(() => Lines).inverseOf('order');
  products = many(() => Products).through(
    () => Lines,
    (link) => [link.orderId, link.productId],
  );
}

/** No plugin extends it. */
class Lines extends Table('lines') {
  orderId = integer()
    .notNull()
    .references(() => Orders);
  productId = integer()
    .notNull()
    .references(() => Products);

  order = one(() => Orders, this.orderId);
  product = one(() => Products, this.productId);

  protected constraints() {
    return [primaryKey([this.orderId, this.productId])];
  }
}

class Products extends Table('products') {
  id = integer().primaryKey();
  name = string().notNull();

  lines = many(
    () => Lines,
    (lines) => ({ from: [this.id], to: [lines.productId] }),
  );
}

const id: MigrationColumn = {
  name: 'id',
  type: { kind: 'integer' },
  notNull: true,
};

const createTables = defineMigration({
  id: '20261216000000_create_tables',
  version: null,

  async up(ctx) {
    await ctx.createTable('orders', {
      columns: [id, { name: 'previous_id', type: { kind: 'integer' } }],
      primaryKey: { name: 'orders_pkey', columns: ['id'] },
    });

    await ctx.createTable('products', {
      columns: [id, { name: 'name', type: { kind: 'string' }, notNull: true }],
      primaryKey: { name: 'products_pkey', columns: ['id'] },
    });

    await ctx.createTable('lines', {
      columns: [
        { ...id, name: 'order_id' },
        { ...id, name: 'product_id' },
      ],
      primaryKey: { name: 'lines_pkey', columns: ['order_id', 'product_id'] },
    });
  },
});

const shop = defineCore({
  name: 'shop',
  tables: { Orders, Lines, Products },
  actions: {},
  migrations: testMigrations('@test/shop', [createTables]),
});

type Shop = typeof shop;

// ---------------------------------------------------------------------------
// The plugins
// ---------------------------------------------------------------------------

class OrderDelivery extends TableExtension(Orders, 'delivery') {
  day = date();
}

class ProductDelivery extends TableExtension(Products, 'delivery') {
  weight = integer();
}

class ProductReviews extends TableExtension(Products, 'reviews') {
  rating = integer().notNull().default(0);
}

const delivery = definePlugin((_core: Shop) => ({
  name: 'delivery',
  extend: { tables: { Orders: OrderDelivery, Products: ProductDelivery } },

  migrations: testMigrations('@test/delivery', [
    defineMigration({
      id: '20261216000001_add_delivery',
      version: null,
      core: '0.0.0',

      async up(ctx) {
        await ctx
          .coreTable('orders')
          .addColumn({ name: 'day', type: { kind: 'date' } });
        await ctx
          .coreTable('products')
          .addColumn({ name: 'weight', type: { kind: 'integer' } });
      },
    }),
  ]),
}));

const reviews = definePlugin((_core: Shop) => ({
  name: 'reviews',
  extend: { tables: { Products: ProductReviews } },

  migrations: testMigrations('@test/reviews', [
    defineMigration({
      id: '20261216000001_add_reviews',
      version: null,
      core: '0.0.0',

      up: (ctx) =>
        ctx.coreTable('products').addColumn({
          name: 'rating',
          type: { kind: 'integer' },
          notNull: true,
          default: 0,
        }),
    }),
  ]),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

let testDb: TestDb;
let tradk: Tradk<Shop, { delivery: typeof delivery; rev: typeof reviews }>;

const first = { id: 1, previousId: null, delivery: { day: '2026-12-20' } };
const second = { id: 2, previousId: 1, delivery: { day: null } };
const mug = {
  id: 10,
  name: 'Mug',
  delivery: { weight: 300 },
  rev: { rating: 5 },
};

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: { delivery, rev: reviews },
  });

  await tradk.start();

  await testDb.db.insert(tradk.tables.Orders).values([first, second]);
  await testDb.db.insert(tradk.tables.Products).values(mug);
  await testDb.db
    .insert(tradk.tables.Lines)
    .values({ orderId: 2, productId: 10 });
});

afterAll(async () => {
  await testDb?.drop();
});

describe("relations in the app's tables", () => {
  it("load the plugins' columns, through a table no plugin extends", async () => {
    const [order] = await testDb.db
      .query(tradk.tables.Orders)
      .where((o) => eq(o.id, 2))
      .with({ previous: true, lines: { with: { product: true } } });

    expect(order).toEqual({
      ...second,
      previous: first,
      lines: [{ orderId: 2, productId: 10, product: mug }],
    });

    expectTypeOf(order!.previous!.delivery.day).toEqualTypeOf<string | null>();
    expectTypeOf(order!.previous).toBeNullable();
    expectTypeOf(order!.lines[0]!.product.rev.rating).toEqualTypeOf<number>();
    expectTypeOf(order!.lines[0]!.product.delivery.weight).toEqualTypeOf<
      number | null
    >();
  });

  it('load them in many-to-many relations, and back', async () => {
    const [order] = await testDb.db
      .query(tradk.tables.Orders)
      .where((o) => eq(o.id, 2))
      .with({ products: { with: { lines: { with: { order: true } } } } });

    expect(order!.products).toEqual([
      { ...mug, lines: [{ orderId: 2, productId: 10, order: second }] },
    ]);

    expectTypeOf(order!.products[0]!.rev.rating).toEqualTypeOf<number>();
    expectTypeOf(
      order!.products[0]!.lines[0]!.order.delivery.day,
    ).toEqualTypeOf<string | null>();
  });

  it('can be added by the app', async () => {
    class LinesInApp extends tradk.tables.Lines {
      appOrder = one(() => tradk.tables.Orders, this.orderId);
    }

    class OrdersInApp extends tradk.tables.Orders {
      replacedBy = many(
        () => tradk.tables.Orders,
        (next) => ({ from: [this.id], to: [next.previousId] }),
      );
      appLines = many(() => LinesInApp).inverseOf('appOrder');
      appProducts = many(() => tradk.tables.Products).through(
        () => Lines,
        (link) => [link.orderId, link.productId],
      );
    }

    const [previous, order] = await testDb.db
      .query(OrdersInApp)
      .orderBy((o) => o.id)
      .with({
        replacedBy: { with: { products: true } },
        appLines: { with: { appOrder: true } },
        appProducts: true,
      });

    expect(previous).toEqual({
      ...first,
      replacedBy: [{ ...second, products: [mug] }],
      appLines: [],
      appProducts: [],
    });

    expect(order).toMatchObject({
      replacedBy: [],
      appLines: [{ appOrder: second }],
      appProducts: [mug],
    });

    expectTypeOf(
      previous!.replacedBy[0]!.products[0]!.delivery.weight,
    ).toEqualTypeOf<number | null>();
    expectTypeOf(order!.appLines[0]!.appOrder.delivery.day).toEqualTypeOf<
      string | null
    >();
  });

  it("don't accept what isn't a relation", () => {
    const query = testDb.db.query(tradk.tables.Lines);

    expect(() =>
      // @ts-expect-error a plugin's columns aren't a relation
      query.with({ product: { with: { rev: true } } }).toSQL(),
    ).toThrow();
  });
});

describe('the core', () => {
  it("doesn't see the plugins' columns in its own relations", async () => {
    const [line] = await testDb.db
      .query(Lines)
      .with({ product: true, order: true });

    expect(line).toEqual({
      orderId: 2,
      productId: 10,
      product: { id: 10, name: 'Mug' },
      order: { id: 2, previousId: 1 },
    });
    expectTypeOf(line!.product).not.toHaveProperty('rev');
  });
});

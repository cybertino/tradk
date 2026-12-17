import {
  eq,
  Table,
  TableExtension,
  integer,
  uuid,
  type RowOf,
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
  defineAction,
  defineCore,
  definePlugin,
  extendAction,
  type Tradk,
} from '../src/index.js';
import delivery, { Shipments } from './fixtures/delivery.js';
import { testMigrations } from './fixtures/migrations.js';
import shop, { Orders, type Shop } from './fixtures/shop.js';
import yoyoDelivery from './fixtures/yoyoDelivery.js';

type Plugins = { delivery: typeof delivery; yoyoDelivery: typeof yoyoDelivery };

let testDb: TestDb;
let tradk: Tradk<Shop, Plugins>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: { delivery, yoyoDelivery },
  });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

/** The order as the app sees it, with all plugins' columns. */
async function readOrder(id: string) {
  const [order] = await testDb.db
    .query(tradk.tables.Orders)
    .where((o) => eq(o.id, id));

  return order!;
}

async function ordersOf(customer: string) {
  return await testDb.db
    .query(tradk.tables.Orders)
    .where((o) => eq(o.customer, customer));
}

describe('an action extended by plugins', () => {
  it("takes the plugins' data and returns what they add", async () => {
    const order = await tradk.run(() =>
      tradk.actions.createOrder(
        { customer: 'Ada' },
        {
          delivery: { deliveryDate: '2026-12-20' },
          yoyoDelivery: { zone: '7' },
        },
      ),
    );

    expect(order).toEqual({
      id: expect.any(String),
      delivery: { shipmentId: expect.any(String) },
    });
    expectTypeOf(order.delivery.shipmentId).toEqualTypeOf<string>();

    const read = await readOrder(order.id);

    // `zone` was converted by the plugin's schema
    expect(read).toEqual({
      id: order.id,
      customer: 'Ada',
      delivery: { deliveryDate: '2026-12-20' },
      yoyoDelivery: { zone: 7 },
    });
    expectTypeOf(read.yoyoDelivery.zone).toEqualTypeOf<number | null>();
    expectTypeOf(read).toEqualTypeOf<RowOf<typeof tradk.tables.Orders>>();
  });

  it('works without their data', async () => {
    const order = await tradk.run(() =>
      tradk.actions.createOrder({ customer: 'Bo' }),
    );

    expect(await readOrder(order.id)).toMatchObject({
      delivery: { deliveryDate: null },
      yoyoDelivery: { zone: 0 },
    });
  });

  it('is extended when another action calls it', async () => {
    const { orderId } = await tradk.run(() =>
      tradk.actions.checkout({ customer: 'Cy' }),
    );
    const shipments = await tradk.run(() =>
      tradk.plugins.delivery.actions.getShipments(orderId),
    );

    expect(shipments).toEqual([{ id: expect.any(String), orderId }]);
  });

  it('rejects invalid data before it runs', async () => {
    const invalid = tradk.run(() =>
      tradk.actions.createOrder(
        { customer: 'Di' },
        { delivery: { deliveryDate: 'soon' } },
      ),
    );

    await expect(invalid).rejects.toThrow('delivery: deliveryDate:');
    expect(await ordersOf('Di')).toEqual([]);
  });

  it('rejects data nothing takes', async () => {
    await tradk.run(async () => {
      await expect(
        // @ts-expect-error not a plugin of this app
        tradk.actions.createOrder({ customer: 'Ed' }, { loyalty: {} }),
      ).rejects.toThrow('No plugin "loyalty"');

      await expect(
        // @ts-expect-error no plugin extends checkout
        tradk.actions.checkout({ customer: 'Ed' }, { delivery: {} }),
      ).rejects.toThrow('No plugin "delivery"');
    });
  });
});

describe("an action that reads the core's tables", () => {
  it("returns the plugins' columns", async () => {
    const { id } = await tradk.run(() =>
      tradk.actions.createOrder(
        { customer: 'Ed' },
        { delivery: { deliveryDate: '2026-12-21' } },
      ),
    );

    const { order, found } = await tradk.run(() => tradk.actions.getOrder(id));

    expect(found).toBe(true);
    expect(order).toEqual({
      id,
      customer: 'Ed',
      delivery: { deliveryDate: '2026-12-21' },
      yoyoDelivery: { zone: 0 },
    });
    expectTypeOf(order!.delivery.deliveryDate).toEqualTypeOf<string | null>();
    expectTypeOf(order!.yoyoDelivery.zone).toEqualTypeOf<number | null>();
    expectTypeOf(found).toEqualTypeOf<boolean>();
  });

  it("returns only the core's columns to the core", async () => {
    type CoreOrder = Awaited<ReturnType<typeof shop.actions.getOrder>>['order'];

    expectTypeOf<CoreOrder>().toEqualTypeOf<RowOf<typeof Orders> | undefined>();
  });
});

describe("a plugin's `before`", () => {
  it('refuses the action before anything is saved', async () => {
    const before = await testDb.db.query(Shipments);

    const refused = tradk.run(() =>
      tradk.actions.createOrder(
        { customer: 'Gil' },
        { delivery: { deliveryDate: '2025-12-31' } },
      ),
    );

    await expect(refused).rejects.toThrow('The delivery date has passed');
    expect(await ordersOf('Gil')).toEqual([]);
    expect(await testDb.db.query(Shipments)).toEqual(before);
  });

  it("runs for each plugin before the action, and `after` once it's done", async () => {
    const calls: string[] = [];

    const act = defineAction(async (_context, name: string) => {
      calls.push(`action ${name}`);

      return { done: true };
    });

    const core = defineCore({ name: 'calls', tables: {}, actions: { act } });

    const logging = (key: string) =>
      definePlugin((c: typeof core) => ({
        name: key,

        extend: {
          actions: {
            act: extendAction(c.actions.act, {
              before: (_context, { input }) =>
                void calls.push(`${key} before ${input}`),
              after: (_context, { result }) =>
                void calls.push(`${key} after ${result.done}`),
            }),
          },
        },
      }));

    const app = createTradk({
      db: testDb.driver,
      core,
      plugins: { first: logging('first'), second: logging('second') },
    });

    expect(await app.run(() => app.actions.act('Ada'))).toEqual({ done: true });

    expect(calls).toEqual([
      'first before Ada',
      'second before Ada',
      'action Ada',
      'first after true',
      'second after true',
    ]);
  });
});

describe('the transaction', () => {
  it('undoes the action and other plugins when a plugin fails', async () => {
    const before = await testDb.db.query(Shipments);

    const failing = tradk.run(() =>
      tradk.actions.createOrder(
        { customer: 'Flo' },
        { yoyoDelivery: { zone: '13' } },
      ),
    );

    await expect(failing).rejects.toThrow('No delivery to zone 13');
    expect(await ordersOf('Flo')).toEqual([]);
    expect(await testDb.db.query(Shipments)).toEqual(before);
  });

  it('undoes nested actions and their plugins', async () => {
    const before = await testDb.db.query(Shipments);

    await expect(
      tradk.run(() => tradk.actions.checkout({ customer: 'Gus', fail: true })),
    ).rejects.toThrow('Payment failed');
    expect(await ordersOf('Gus')).toEqual([]);
    expect(await testDb.db.query(Shipments)).toEqual(before);
  });
});

describe('createTradk', () => {
  it("leaves the core as it is, so another app doesn't see the plugins", async () => {
    const plain = createTradk({ db: testDb.driver, core: shop });
    const order = await plain.run(() =>
      plain.actions.createOrder({ customer: 'Hal' }),
    );

    expect(order).toEqual({ id: expect.any(String) });
    expect(plain.tables.Orders).toBe(Orders);
    expect(
      await testDb.db.query(Orders).where((o) => eq(o.id, order.id)),
    ).toEqual([{ id: order.id, customer: 'Hal' }]);
  });

  it('applies the migrations once', async () => {
    const restarted = createTradk({
      db: testDb.driver,
      core: shop,
      plugins: { delivery, yoyoDelivery },
    });

    await expect(restarted.start()).resolves.toBeUndefined();
  });

  it("refuses to run when a plugin's key has changed", async () => {
    const renamed = tradk
      .migrations()
      .map((migrations) =>
        migrations.name === '@test/delivery'
          ? { ...migrations, namespace: 'courier', key: 'courier' }
          : migrations,
      );

    await expect(testDb.driver.applyMigrations(renamed)).rejects.toThrow(
      'The plugin @test/delivery has the key "courier" in this app',
    );
  });

  it('rejects a plugin that uses another copy of the core', () => {
    class OtherOrders extends Table('orders') {
      id = uuid().primaryKey();
    }

    class Ext extends TableExtension(OtherOrders, 'gift') {
      wrap = integer();
    }

    class Gifts extends Table('gifts') {
      orderId = uuid().references(() => OtherOrders);
    }

    const migrations = testMigrations('@test/gift', []);
    const extending = definePlugin((_core: Shop) => ({
      name: 'gift',
      migrations,
      extend: { tables: { Orders: Ext as any } },
    }));
    const referencing = definePlugin((_core: Shop) => ({
      name: 'gift',
      migrations,
      tables: { Gifts },
    }));

    expect(() =>
      createTradk({
        db: testDb.driver,
        core: shop,
        plugins: { gift: extending },
      }),
    ).toThrow('peer dependency');
    expect(() =>
      createTradk({
        db: testDb.driver,
        core: shop,
        plugins: { gift: referencing },
      }),
    ).toThrow('peer dependency');
  });

  it("rejects a key that is one of the table's fields", () => {
    class Products extends Table('products') {
      id = uuid().primaryKey();
      stock = integer();
    }

    class ProductStock extends TableExtension(Products, 'warehouse') {
      shelf = integer();
    }

    const core = defineCore({
      name: 'catalog',
      tables: { Products },
      actions: {},
    });

    const plugin = definePlugin((_core: typeof core) => ({
      name: 'warehouse',
      migrations: testMigrations('@test/warehouse', []),
      extend: { tables: { Products: ProductStock } },
    }));

    expect(() =>
      createTradk({ db: testDb.driver, core, plugins: { stock: plugin } }),
    ).toThrow('"stock"');
  });
});

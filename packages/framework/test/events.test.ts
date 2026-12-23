import { randomUUID } from 'node:crypto';
import {
  defineMigration,
  eq,
  randomUuid,
  string,
  Table,
  uuid,
} from '@tradk/db';
import {
  afterAll,
  beforeAll,
  beforeEach,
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
  defineEvent,
  definePlugin,
  emit,
  type ActionContext,
  type Tradk,
} from '../src/index.js';
import { testMigrations } from './fixtures/migrations.js';

class Orders extends Table('orders') {
  id = uuid().primaryKey().default(randomUuid());
  customer = string().notNull();
}

/** What the handlers did, to see what was saved. */
class Notes extends Table('notes') {
  id = uuid().primaryKey().default(randomUuid());
  text = string().notNull();
}

const orderPlaced = defineEvent<{ orderId: string; customer: string }>();
const noteTaken = defineEvent<{ text: string }>();

const takeNote = defineAction(async ({ db }, text: string) => {
  await db.insert(Notes).values({ text });

  await emit(noteTaken, { text });
});

const placeOrder = defineAction(
  async ({ db }, order: { customer: string; fail?: boolean }) => {
    const [created] = await db
      .insert(Orders)
      .values({ customer: order.customer })
      .returning();

    await emit(orderPlaced, { orderId: created!.id, customer: order.customer });

    if (order.fail) {
      throw new Error('Payment failed');
    }

    return { id: created!.id };
  },
);

/** Calls another action that emits: its events are handled when this one is done. */
const checkout = defineAction(async ({ db }, customer: string) => {
  const order = await placeOrder({ customer });

  await db.insert(Notes).values({ text: `checkout ${customer}` });

  return order;
});

const createTables = defineMigration({
  id: '20261221000000_create_tables',
  version: null,

  async up(ctx) {
    await ctx.createTable('orders', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'customer', type: { kind: 'string' }, notNull: true },
      ],
      primaryKey: { name: 'orders_pkey', columns: ['id'] },
    });

    await ctx.createTable('notes', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'text', type: { kind: 'string' }, notNull: true },
      ],
      primaryKey: { name: 'notes_pkey', columns: ['id'] },
    });
  },
});

const shop = defineCore({
  name: 'shop',
  tables: { Orders, Notes },
  actions: { placeOrder, checkout, takeNote },
  events: { orderPlaced, noteTaken },
  migrations: testMigrations('@test/shop', [createTables]),
});

type Shop = typeof shop;

/** What each handler does, set by the tests. */
const behaviour = {
  loyaltyFails: false,
  noteTakenSeen: vi.fn(),
};

async function note({ db }: ActionContext, text: string): Promise<void> {
  await db.insert(Notes).values({ text });
}

/** Sees the order, since its handler runs after the action. */
async function noteOrder(context: ActionContext, orderId: string) {
  const order = await context.db
    .query(Orders)
    .where((o) => eq(o.id, orderId))
    .first();

  await note(context, `seen ${order?.customer}`);
}

const loyalty = definePlugin((_core: Shop) => ({
  name: 'loyalty',

  on: {
    orderPlaced: async (context, { customer }) => {
      await note(context, `points ${customer}`);
      await takeNote(`loyalty ${customer}`);

      if (behaviour.loyaltyFails) {
        throw new Error('No points today');
      }
    },
  },
}));

const audit = definePlugin((_core: Shop) => ({
  name: 'audit',

  on: {
    orderPlaced: async (context, { orderId }) => {
      await noteOrder(context, orderId);
    },

    noteTaken: (_context, { text }) => {
      behaviour.noteTakenSeen(text);
    },
  },
}));

let testDb: TestDb;
let tradk: Tradk<Shop, { loyalty: typeof loyalty; audit: typeof audit }>;
let errors: ReturnType<typeof vi.spyOn>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: { loyalty, audit },
    on: {
      orderPlaced: async (context, { customer }) => {
        await note(context, `app ${customer}`);
      },
    },
  });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  behaviour.loyaltyFails = false;
  behaviour.noteTakenSeen.mockClear();
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});

  await testDb.sql('delete from shop.notes; delete from shop.orders');
});

async function notes(): Promise<string[]> {
  const rows = await testDb.db.query(Notes);

  return rows.map((row) => row.text).sort();
}

describe('events', () => {
  it("run the plugins' handlers and the app's after the action, in its transaction", async () => {
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));

    expect(await notes()).toEqual([
      'app Ada',
      'loyalty Ada',
      'points Ada',
      'seen Ada',
    ]);
  });

  it('handle what handlers emit', async () => {
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));

    expect(behaviour.noteTakenSeen).toHaveBeenCalledExactlyOnceWith(
      'loyalty Ada',
    );
  });

  it("undo only a failed handler's changes and events, and log it", async () => {
    behaviour.loyaltyFails = true;

    const order = await tradk.run(() =>
      tradk.actions.placeOrder({ customer: 'Ada' }),
    );

    expect(order.id).toBeDefined();
    expect(await notes()).toEqual(['app Ada', 'seen Ada']);
    expect(behaviour.noteTakenSeen).not.toHaveBeenCalled();
    expect(errors).toHaveBeenCalledWith(
      'The plugin "loyalty" failed to handle "orderPlaced"; what it changed is undone.',
      expect.any(Error),
    );
  });

  it("aren't handled when the action fails", async () => {
    await expect(
      tradk.run(() =>
        tradk.actions.placeOrder({ customer: 'Ada', fail: true }),
      ),
    ).rejects.toThrow('Payment failed');

    expect(await notes()).toEqual([]);
    expect(await testDb.db.query(Orders)).toEqual([]);
  });

  it('from a nested action are handled when the first action is done', async () => {
    await tradk.run(() => tradk.actions.checkout('Ada'));

    expect(await notes()).toEqual([
      'app Ada',
      'checkout Ada',
      'loyalty Ada',
      'points Ada',
      'seen Ada',
    ]);
  });

  it('need a context', async () => {
    await expect(emit(noteTaken, { text: 'outside' })).rejects.toThrow(
      'outside a context',
    );
  });

  it('give handlers the payload of their event', () => {
    definePlugin((_core: Shop) => ({
      name: 'typed',

      on: {
        orderPlaced: (_context, payload) => {
          expectTypeOf(payload).toEqualTypeOf<{
            orderId: string;
            customer: string;
          }>();
        },
      },
    }));
  });

  it("can't be handled if the core doesn't have them", () => {
    const stray = definePlugin((_core: Shop) => ({
      name: 'stray',
      on: { orderShipped: () => {} } as {},
    }));

    expect(() =>
      createTradk({ db: testDb.driver, core: shop, plugins: { stray } }),
    ).toThrow(
      'The plugin "stray" handles the event "orderShipped", which "shop" doesn\'t have.',
    );
  });
});

describe('events emitted outside an action', () => {
  const place = () =>
    tradk.run(() =>
      emit(orderPlaced, { orderId: randomUUID(), customer: 'Ada' }),
    );

  it('are handled when emit() resolves, with what handlers emit', async () => {
    await place();

    expect(await notes()).toEqual([
      'app Ada',
      'loyalty Ada',
      'points Ada',
      'seen undefined',
    ]);
    expect(behaviour.noteTakenSeen).toHaveBeenCalledExactlyOnceWith(
      'loyalty Ada',
    );
  });

  it("undo only a failed handler's changes and events, and log it", async () => {
    behaviour.loyaltyFails = true;

    await place();

    expect(await notes()).toEqual(['app Ada', 'seen undefined']);
    expect(behaviour.noteTakenSeen).not.toHaveBeenCalled();
    expect(errors).toHaveBeenCalledExactlyOnceWith(
      'The plugin "loyalty" failed to handle "orderPlaced"; what it changed is undone.',
      expect.any(Error),
    );
  });
});

import {
  defineMigration,
  eq,
  randomUuid,
  string,
  Table,
  uuid,
} from '@tradk/db';

import { defineAction, defineCore } from '../../src/index.js';
import { testMigrations } from './migrations.js';

export class Orders extends Table('orders') {
  id = uuid().primaryKey().default(randomUuid());
  customer = string().notNull();
}

export const createOrder = defineAction(
  async ({ db }, order: { customer: string }) => {
    const [created] = await db.insert(Orders).values(order).returning();

    return { id: created!.id };
  },
);

/** Reads the core's table: the app gets the plugins' columns too. */
export const getOrder = defineAction(async ({ db }, id: string) => {
  const order = await db
    .query(Orders)
    .where((o) => eq(o.id, id))
    .first();

  return { order, found: order !== undefined };
});

/** Calls another action, which plugins extend. */
export const checkout = defineAction(
  async (_context, cart: { customer: string; fail?: boolean }) => {
    const order = await createOrder({ customer: cart.customer });

    if (cart.fail) {
      throw new Error('Payment failed');
    }

    return { orderId: order.id };
  },
);

const createTables = defineMigration({
  id: '20261216000000_create_tables',
  version: null,

  up: (ctx) =>
    ctx.createTable('orders', {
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
    }),

  down: (ctx) => ctx.dropTable('orders'),
});

const shop = defineCore({
  name: 'shop',
  tables: { Orders },
  actions: { createOrder, getOrder, checkout },
  migrations: testMigrations('@test/shop', [createTables]),
});

export type Shop = typeof shop;

export default shop;

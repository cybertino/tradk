import {
  date,
  defineMigration,
  eq,
  randomUuid,
  Table,
  TableExtension,
  uuid,
} from '@tradk/db';
import { z } from 'zod';

import { defineAction, definePlugin, extendAction } from '../../src/index.js';
import { testMigrations } from './migrations.js';
import shopCore, { type Shop } from './shop.js';

export class Shipments extends Table('shipments') {
  id = uuid().primaryKey().default(randomUuid());
  orderId = uuid()
    .notNull()
    .references(() => shopCore.tables.Orders);
}

export class OrderDelivery extends TableExtension(
  shopCore.tables.Orders,
  'delivery',
) {
  deliveryDate = date();
}

const getShipments = defineAction(async ({ db }, orderId: string) => {
  return await db.query(Shipments).where((s) => eq(s.orderId, orderId));
});

const createTables = defineMigration({
  id: '20261216000001_create_tables',
  version: null,
  core: '0.0.0',

  async up(ctx) {
    await ctx.createTable('shipments', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'order_id', type: { kind: 'uuid' }, notNull: true },
      ],
      primaryKey: { name: 'shipments_pkey', columns: ['id'] },
    });

    await ctx.addForeignKey('shipments', {
      name: 'shipments_order_id_fkey',
      columns: ['order_id'],
      references: { core: true, table: 'orders', columns: ['id'] },
    });

    await ctx.coreTable('orders').addColumn({
      name: 'delivery_date',
      type: { kind: 'date' },
    });
  },
});

export default definePlugin((core: Shop) => ({
  name: 'delivery',
  tables: { Shipments },
  actions: { getShipments },
  migrations: testMigrations('@test/delivery', [createTables]),

  extend: {
    tables: { Orders: OrderDelivery },

    actions: {
      createOrder: extendAction(core.actions.createOrder, {
        input: z.object({ deliveryDate: z.iso.date() }),

        before: (_context, { data }) => {
          if (data && data.deliveryDate < '2026-01-01') {
            throw new Error('The delivery date has passed');
          }
        },

        after: async ({ db }, { result, data }) => {
          const [shipment] = await db
            .insert(Shipments)
            .values({ orderId: result.id })
            .returning();

          if (data) {
            await db
              .update(OrderDelivery)
              .set({ delivery: { deliveryDate: data.deliveryDate } })
              .where((o) => eq(o.id, result.id));
          }

          return { shipmentId: shipment!.id };
        },
      }),
    },
  },
}));

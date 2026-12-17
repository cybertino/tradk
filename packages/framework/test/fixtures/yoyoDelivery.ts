import { defineMigration, eq, integer, TableExtension } from '@tradk/db';
import { z } from 'zod';

import { definePlugin, extendAction } from '../../src/index.js';
import { testMigrations } from './migrations.js';
import shopCore, { type Shop } from './shop.js';

export class OrderDelivery extends TableExtension(
  shopCore.tables.Orders,
  'delivery',
) {
  zone = integer();
}

const addZone = defineMigration({
  id: '20261216000001_add_zone',
  version: null,
  core: '0.0.0',

  up: (ctx) =>
    ctx
      .coreTable('orders')
      .addColumn({ name: 'zone', type: { kind: 'integer' } }),
});

/** Another vendor's plugin, with the same name as the other one. */
export default definePlugin((core: Shop) => ({
  name: 'delivery',
  migrations: testMigrations('@yoyo/delivery', [addZone]),

  extend: {
    tables: { Orders: OrderDelivery },

    actions: {
      createOrder: extendAction(core.actions.createOrder, {
        input: z.object({ zone: z.coerce.number<string>() }),

        after: async ({ db }, { result, data }) => {
          if (data?.zone === 13) {
            throw new Error('No delivery to zone 13');
          }

          await db
            .update(OrderDelivery)
            .set({ delivery: { zone: data?.zone ?? 0 } })
            .where((o) => eq(o.id, result.id));
        },
      }),
    },
  },
}));

import { eq } from '@tradk/db';
import {
  definePlugin,
  extendAction,
  type ActionContext,
} from '@tradk/framework';
import type { Shop } from '@tradk/shop';
import { z } from 'zod';

import { CustomerLoyalty } from './customerLoyalty.table.js';
import migrations from './migrations/index.js';

export { CustomerLoyalty };

const LoyaltyChanges = z.object({ points: z.int().nonnegative() });

/**
 * An example plugin: customers have points, which staff can change. A
 * completed order gives its customer a point per whole unit of its total.
 */
export default definePlugin((core: Shop) => ({
  name: 'loyalty',
  migrations,

  extend: {
    tables: { Customers: CustomerLoyalty },

    actions: {
      updateCustomer: extendAction(core.actions.updateCustomer, {
        input: LoyaltyChanges,

        after: async ({ db }, { input, data }) => {
          if (data) {
            await db
              .update(CustomerLoyalty)
              .set({ loyalty: data })
              .where((t) => eq(t.id, input.id));
          }
        },
      }),
    },
  },

  on: {
    orderCompleted: (context, { orderId }) =>
      awardPoints(core, context, orderId),
  },
}));

async function awardPoints(
  core: Shop,
  { db }: ActionContext,
  orderId: string,
): Promise<void> {
  const { Orders } = core.tables;
  const order = await db
    .query(Orders)
    .where((t) => eq(t.id, orderId))
    .with({ quote: true })
    .first();
  const customerId = order?.quote.customerId;

  if (!customerId) {
    return;
  }

  // Locked: another order may give the customer points at the same time
  const customer = await db
    .query(CustomerLoyalty)
    .where((t) => eq(t.id, customerId))
    .forUpdate()
    .first();
  const points = customer!.loyalty.points + Math.floor(order.quote.total / 100);

  await db
    .update(CustomerLoyalty)
    .set({ loyalty: { points } })
    .where((t) => eq(t.id, customerId));
}

import { eq } from '@tradk/db';
import { definePlugin, extendAction } from '@tradk/framework';
import type { Shop } from '@tradk/shop';
import { z } from 'zod';

import { CustomerLoyalty } from './customerLoyalty.table.js';
import migrations from './migrations/index.js';

export { CustomerLoyalty };

const LoyaltyChanges = z.object({ points: z.int().nonnegative() });

/** An example plugin: customers have points, which staff can change. */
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
}));

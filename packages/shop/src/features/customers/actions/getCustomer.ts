import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Customers } from '../tables/index.js';

export const getCustomer = defineAction(async ({ db }, id: string) => {
  const customer = await db
    .query(Customers)
    .where((t) => eq(t.id, id))
    .first();

  return found(customer, Customers, id);
});

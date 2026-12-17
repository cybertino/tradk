import { defineAction } from '@tradk/framework';

import { Customers } from '../tables/index.js';
import { normalizedEmail } from '../utils/normalizedEmail.js';

export interface NewCustomer {
  name?: string | null;
  /** Unique, whatever its case. */
  email?: string | null;
  phone?: string | null;
}

export const createCustomer = defineAction(
  async ({ db }, params: NewCustomer) => {
    const [customer] = await db
      .insert(Customers)
      .values({ ...params, email: normalizedEmail(params.email) })
      .returning((t) => ({ id: t.id }));

    return customer!;
  },
);

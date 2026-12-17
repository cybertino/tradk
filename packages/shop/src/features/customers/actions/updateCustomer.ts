import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/utils/found.js';
import { Customers } from '../tables/index.js';
import { normalizedEmail } from '../utils/normalizedEmail.js';
import type { NewCustomer } from './createCustomer.js';

export type CustomerChanges = NewCustomer & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateCustomer = defineAction(
  async ({ db }, { id, ...changes }: CustomerChanges) => {
    const [updated] = await db
      .update(Customers)
      .set({ ...changes, email: normalizedEmail(changes.email) })
      .where((t) => eq(t.id, id))
      .returning((t) => ({ id: t.id }));

    return found(updated, Customers, id);
  },
);

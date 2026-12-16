import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { normalizedEmail } from '../normalizedEmail.js';
import { Customers } from '../tables/index.js';
import type { NewCustomer } from './createCustomer.js';

export type CustomerChanges = NewCustomer & { id: string };

/** Changes the given fields, and leaves the others. */
export const updateCustomer = defineAction(async ({ db }, { id, ...changes }: CustomerChanges) => {
  const [updated] = await db
    .update(Customers)
    .set({ ...changes, email: normalizedEmail(changes.email) })
    .where((t) => eq(t.id, id))
    .returning((t) => ({ id: t.id }));

  return found(updated, 'Customer', id);
});

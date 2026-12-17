import type { Handlers } from '@tradk/api/server';

import type { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const customerHandlers = {
  listCustomers: ({ query }) => actions.listCustomers(query),
  getCustomer: ({ params: { id } }) => actions.getCustomer(id),

  updateCustomer: async ({ params: { id }, body: { loyalty, ...changes } }) => {
    await actions.updateCustomer({ ...changes, id }, { loyalty });
  },
} satisfies Partial<Handlers<typeof adminRoutes>>;

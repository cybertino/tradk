import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const customerHandlers = defineHandlers(adminRoutes, {
  listCustomers: ({ query }) => actions.listCustomers(query),

  getCustomer: ({ params: { id } }) => actions.getCustomer(id),

  updateCustomer: async ({ params: { id }, body: { loyalty, ...changes } }) => {
    await actions.updateCustomer({ ...changes, id }, { loyalty });
  },
});

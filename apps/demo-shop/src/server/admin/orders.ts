import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const orderHandlers = defineHandlers(adminRoutes, {
  listOrders: ({ query }) => actions.listOrders(query),
  getOrder: ({ params: { id } }) => actions.getOrder(id),

  cancelOrder: async ({ params: { id } }) => {
    await actions.cancelOrder(id);
  },

  completeOrder: async ({ params: { id } }) => {
    await actions.completeOrder(id);
  },
});

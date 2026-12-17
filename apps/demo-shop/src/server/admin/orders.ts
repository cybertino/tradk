import type { Handlers } from '@tradk/api/server';

import type { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const orderHandlers = {
  listOrders: ({ query }) => actions.listOrders(query),
  getOrder: ({ params: { id } }) => actions.getOrder(id),

  cancelOrder: async ({ params: { id } }) => {
    await actions.cancelOrder(id);
  },

  completeOrder: async ({ params: { id } }) => {
    await actions.completeOrder(id);
  },
} satisfies Partial<Handlers<typeof adminRoutes>>;

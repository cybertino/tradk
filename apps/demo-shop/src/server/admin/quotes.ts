import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { tradk } from '../tradk';

const { actions } = tradk;

export const quoteHandlers = defineHandlers(adminRoutes, {
  listQuotes: ({ query }) => actions.listQuotes(query),
  getQuote: ({ params: { id } }) => actions.getQuote(id),
});

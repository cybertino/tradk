import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { texter } from '../texter';
import { tradk } from '../tradk';

const { actions } = tradk.plugins.smsLog;

export const smsHandlers = defineHandlers(adminRoutes, {
  listSentSms: async ({ query: { recipient: phone, ...query } }) => {
    if (phone === undefined) {
      return actions.listSentSms(query);
    }

    // Customers write their phones in many ways, and the log has one
    const recipient = texter.numberOf(phone);

    return recipient
      ? actions.listSentSms({ ...query, recipient })
      : { messages: [], hasMore: false };
  },

  retrySms: async ({ params: { id } }) => {
    await texter.retry(id);
  },
});

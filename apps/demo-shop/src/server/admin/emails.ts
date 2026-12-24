import { defineHandlers } from '@tradk/api/server';

import { adminRoutes } from '../../contract/admin';
import { mailer } from '../mailer';
import { tradk } from '../tradk';

const { actions } = tradk.plugins.emailLog;

export const emailHandlers = defineHandlers(adminRoutes, {
  listSentEmails: ({ query }) => actions.listSentEmails(query),
  getSentEmail: ({ params: { id } }) => actions.getSentEmail(id),

  resendEmail: async ({ params: { id }, body: { to } }) => {
    await mailer.resend({ emailId: id, to });
  },

  retryEmail: async ({ params: { id } }) => {
    await mailer.retry(id);
  },
});

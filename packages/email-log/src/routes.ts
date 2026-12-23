import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

const SentEmail = z.object({
  id: z.string(),
  name: z.string(),
  recipient: z.string(),
  subject: z.string(),
  sentAt: dateTime(),
  /** Why there's no `content`. */
  missingReason: z.enum(['expired', 'not_kept']).nullable(),
});

const ById = z.object({ id: z.string() });

/**
 * What `<SentEmails>` and `emailLogPages()` call, for the app's contract:
 *
 *   export const adminRoutes = { ...shopAdminRoutes(), ...emailLogRoutes };
 *
 * The app's server implements them with the plugin's actions and the mailer's
 * `resend()`.
 */
export const emailLogRoutes = {
  /** The newest first: all, or those to an address or about something. */
  listSentEmails: defineRoute({
    method: 'get',
    path: '/sent-emails',
    query: z.object({
      search: z.string().optional(),
      recipient: z.string().optional(),
      reference: z.string().optional(),
      page: z.coerce.number<number>().int().positive().default(1),
    }),
    response: {
      200: z.object({ emails: z.array(SentEmail), hasMore: z.boolean() }),
    },
  }),

  getSentEmail: defineRoute({
    method: 'get',
    path: '/sent-emails/:id',
    params: ById,
    response: {
      200: SentEmail.extend({
        content: z.object({ html: z.string() }).optional(),
      }),
    },
    errors: { NOT_FOUND: 404 },
  }),

  /** As it was. The worker sends it. */
  resendEmail: defineRoute({
    method: 'post',
    path: '/sent-emails/:id/resend',
    params: ById,
    body: z.object({ to: z.email() }),
    response: { 204: null },
    errors: { EMAIL_NOT_KEPT: 409 },
  }),
};

export type EmailLogRoutes = typeof emailLogRoutes;

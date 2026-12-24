import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

const Failure = z.object({
  attempt: z.int(),
  failedAt: dateTime(),
  /** The transport's name. */
  transport: z.string(),
  stage: z.enum(['preparing', 'sending']),
  code: z.string().nullable(),
  message: z.string().nullable(),
});

const SentEmail = z.object({
  id: z.string(),
  name: z.string(),
  /** `retrying`: it failed, and will be tried again. */
  status: z.enum(['sent', 'retrying', 'failed']),
  attempts: z.int(),
  failures: z.array(Failure),
  /** Missing, as the subject, if it failed before that was known. */
  recipient: z.string().nullable(),
  subject: z.string().nullable(),
  sentAt: dateTime(),
  /** Why there's no `content`, or it can't be tried again. */
  missingReason: z.enum(['expired', 'not_kept']).nullable(),
});

const ById = z.object({ id: z.string() });

/**
 * What `<SentEmails>` and `emailLogPages()` call, for the app's contract:
 *
 *   export const adminRoutes = { ...shopAdminRoutes(), ...emailLogRoutes };
 *
 * The app's server implements them with the plugin's actions and the mailer's
 * `resend()` and `retry()`.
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
      status: z.enum(['sent', 'unsent']).optional(),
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
        /** The files that went with it. The log doesn't have them. */
        attachments: z
          .array(z.object({ filename: z.string(), size: z.int() }))
          .nullable(),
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

  /** One that failed. It's made anew, and the worker sends it. */
  retryEmail: defineRoute({
    method: 'post',
    path: '/sent-emails/:id/retry',
    params: ById,
    response: { 204: null },
    errors: { EMAIL_NOT_FAILED: 409 },
  }),
};

export type EmailLogRoutes = typeof emailLogRoutes;

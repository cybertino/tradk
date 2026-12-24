import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

const Failure = z.object({
  attempt: z.int(),
  failedAt: dateTime(),
  /** The transport's name. */
  transport: z.string(),
  stage: z.enum(['preparing', 'number', 'sending']),
  code: z.string().nullable(),
  message: z.string().nullable(),
});

const SentSms = z.object({
  id: z.string(),
  name: z.string(),
  /** `retrying`: it failed, and will be tried again. */
  status: z.enum(['sent', 'retrying', 'failed']),
  attempts: z.int(),
  failures: z.array(Failure),
  /** Missing if it failed before that was known. */
  recipient: z.string().nullable(),
  parts: z.int().nullable(),
  sentAt: dateTime(),
  text: z.string().nullable(),
  /** Why there's no `text`, and it can't be tried again. */
  missingReason: z.enum(['expired', 'not_kept']).nullable(),
});

/**
 * What `<SentSms>` and `smsLogPages()` call, for the app's contract:
 *
 *   export const adminRoutes = { ...shopAdminRoutes(), ...smsLogRoutes };
 *
 * The app's server implements them with the plugin's action and the texter's
 * `retry()`. `recipient` is a
 * phone as the customer wrote it, so the server passes on
 * `texter.numberOf(recipient)`.
 */
export const smsLogRoutes = {
  /** The newest first: all, or those to a phone or about something. */
  listSentSms: defineRoute({
    method: 'get',
    path: '/sent-sms',
    query: z.object({
      search: z.string().optional(),
      recipient: z.string().optional(),
      reference: z.string().optional(),
      status: z.enum(['sent', 'unsent']).optional(),
      page: z.coerce.number<number>().int().positive().default(1),
    }),
    response: {
      200: z.object({ messages: z.array(SentSms), hasMore: z.boolean() }),
    },
  }),

  /** One that failed. It's made anew, and the worker sends it. */
  retrySms: defineRoute({
    method: 'post',
    path: '/sent-sms/:id/retry',
    params: z.object({ id: z.string() }),
    response: { 204: null },
    errors: { SMS_NOT_FAILED: 409 },
  }),
};

export type SmsLogRoutes = typeof smsLogRoutes;

import { dateTime, defineRoute } from '@tradk/api';
import { z } from 'zod';

const SentSms = z.object({
  id: z.string(),
  recipient: z.string(),
  parts: z.int(),
  sentAt: dateTime(),
  text: z.string().nullable(),
  /** Why there's no `text`. */
  missingReason: z.enum(['expired', 'not_kept']).nullable(),
});

/**
 * What `<SentSms>` calls, for the app's contract:
 *
 *   export const adminRoutes = { ...shopAdminRoutes(), ...smsLogRoutes };
 *
 * The app's server implements it with the plugin's action. `recipient` is a
 * phone as the customer wrote it, so the server passes on
 * `texter.numberOf(recipient)`.
 */
export const smsLogRoutes = {
  /** The newest first: all, or those to a phone or about something. */
  listSentSms: defineRoute({
    method: 'get',
    path: '/sent-sms',
    query: z.object({
      recipient: z.string().optional(),
      reference: z.string().optional(),
      page: z.coerce.number<number>().int().positive().default(1),
    }),
    response: {
      200: z.object({ messages: z.array(SentSms), hasMore: z.boolean() }),
    },
  }),
};

export type SmsLogRoutes = typeof smsLogRoutes;

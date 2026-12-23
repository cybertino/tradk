import type { ActionContext, JobOptions } from '@tradk/framework';

import type { KeepText } from './log.js';

export interface Sms<TPayload = any, TData extends object = any> {
  /**
   * What the text needs. Runs when the SMS is sent, so the payload only needs
   * ids. Nothing is sent if it returns `undefined`.
   */
  load(context: ActionContext, payload: TPayload): Promise<TData | undefined>;
  /**
   * The phone number, as the customer wrote it. Nothing is sent without one, or
   * if it isn't a mobile one.
   */
  to(data: NoInfer<TData>): string | null | undefined;
  text(data: NoInfer<TData>): string;
  /** What it's about, to find it in the log: e.g. `order:42`. */
  reference?(payload: TPayload): string;
  /**
   * How long the log keeps the text, instead of the log's own setting. `false`
   * for secrets, e.g. a code to sign in.
   */
  keepText?: KeepText;
  /** How its job is retried. */
  job?: JobOptions;
}

export type SmsPayload<S> = S extends Sms<infer P, any> ? P : never;

/**
 *   export const orderReceived = defineSms({
 *     load: async (_context, { orderId }: { orderId: string }) => ({ order: await getOrder(orderId) }),
 *     to: ({ order }) => order.phone,
 *     text: ({ order }) => `We've got your order #${order.number}.`,
 *   });
 *
 * It doesn't know how it's sent: list it in `createTexter({ messages })`.
 */
export function defineSms<TPayload, TData extends object>(
  sms: Sms<TPayload, TData>,
): Sms<TPayload, TData> {
  return sms;
}

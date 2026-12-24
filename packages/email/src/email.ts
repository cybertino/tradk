import type { ActionContext, JobOptions } from '@tradk/framework';
import type { ComponentType } from 'react';

import type { KeepContent } from './log.js';
import type { EmailAttachment } from './transport.js';

/** A module whose default export is the template: a component that takes the email's data. */
export interface EmailTemplate<TData> {
  default: ComponentType<TData>;
}

export interface Email<TPayload = any, TData extends object = any> {
  /**
   * What the template shows. Runs when the email is sent, so the payload only
   * needs ids. Nothing is sent if it returns `undefined`.
   */
  load(context: ActionContext, payload: TPayload): Promise<TData | undefined>;
  /** Nothing is sent without an address, e.g. for a guest who gave none. */
  to(data: NoInfer<TData>): string | null | undefined;
  subject(data: NoInfer<TData>): string;
  /**
   * Imported when an email is rendered, so what only enqueues emails doesn't
   * load React, or need to understand `.tsx` files.
   */
  template(): Promise<EmailTemplate<TData>>;
  /** Data by name, for the preview (`tradk email dev`). */
  samples?: Record<string, NoInfer<TData>>;
  /**
   * Files that go with it, made when it's sent. If that fails, so does the
   * email. They're made again if it's sent again, as the log doesn't keep them.
   * Tests sent from the preview don't have them.
   */
  attachments?(
    payload: TPayload,
  ): Promise<EmailAttachment[]> | EmailAttachment[];
  /** What it's about, to find it in the log: e.g. `order:42`. */
  reference?(payload: TPayload): string;
  /**
   * How long the log keeps what it said, instead of the log's own setting.
   * `false` for emails with secrets, e.g. a link to set a new password.
   */
  keepContent?: KeepContent;
  /** How its job is retried. */
  job?: JobOptions;
}

export type EmailPayload<E> = E extends Email<infer P, any> ? P : never;

/**
 *   export const orderConfirmation = defineEmail({
 *     load: async (_context, { orderId }: { orderId: string }) => ({ order: await getOrder(orderId) }),
 *     to: ({ order }) => order.email,
 *     subject: ({ order }) => `Order #${order.number}`,
 *     template: () => import('./OrderConfirmation.tsx'),
 *   });
 *
 * It doesn't know how it's sent: list it in `createMailer({ emails })`.
 */
export function defineEmail<TPayload, TData extends object>(
  email: Email<TPayload, TData>,
): Email<TPayload, TData> {
  return email;
}

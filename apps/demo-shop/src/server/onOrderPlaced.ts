import { enqueue, type EventHandler } from '@tradk/framework';
import type { orderPlaced } from '@tradk/shop';

import { mailer } from './mailer.ts';
import { texter } from './texter.ts';

/** The worker sends the email and the SMS, so placing the order doesn't wait for them. */
export const onOrderPlaced: EventHandler<typeof orderPlaced> = async (
  _context,
  { orderId },
) => {
  await enqueue(mailer.jobs.orderConfirmation, { orderId });
  await enqueue(texter.jobs.orderReceived, { orderId });
};

import { enqueue, type EventHandler } from '@tradk/framework';
import type { orderPlaced } from '@tradk/shop';

import { mailer } from './mailer.ts';

/** The worker sends the email, so placing the order doesn't wait for it. */
export const onOrderPlaced: EventHandler<typeof orderPlaced> = async (
  _context,
  { orderId },
) => {
  await enqueue(mailer.jobs.orderConfirmation, { orderId });
};

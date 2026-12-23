import { defineJob, enqueue, type EventHandler } from '@tradk/framework';
import shop, { type orderPlaced } from '@tradk/shop';

/**
 * Tells the customer that the order was placed. The demo has no mail server,
 * so it only logs the mail.
 */
export const sendOrderConfirmation = defineJob(
  async (_context, { orderId }: { orderId: string }) => {
    const order = await shop.actions.getOrder(orderId);

    if (!order.email) {
      return;
    }

    console.log(
      `Mail to ${order.email}: your order #${order.number} is placed.`,
    );
  },
);

/** The worker sends the mail, so placing the order doesn't wait for it. */
export const onOrderPlaced: EventHandler<typeof orderPlaced> = async (
  _context,
  { orderId },
) => {
  await enqueue(sendOrderConfirmation, { orderId });
};

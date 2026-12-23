import shop from '@tradk/shop';
import { defineSms } from '@tradk/sms';

import { orderReference } from '../emails/references.ts';

export const orderReceived = defineSms({
  load: async (_context, { orderId }: { orderId: string }) => ({
    order: await shop.actions.getOrder(orderId),
  }),
  to: ({ order }) => order.phone,
  text: ({ order }) =>
    `Demo shop: we've got your order #${order.number}, and will let you know when it's on its way.`,
  reference: ({ orderId }) => orderReference(orderId),
});

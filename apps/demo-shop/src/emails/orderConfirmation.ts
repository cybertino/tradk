import { defineEmail } from '@tradk/email';
import shop from '@tradk/shop';

import type { OrderConfirmationProps } from './OrderConfirmation.tsx';
import { orderConfirmationSamples } from './orderConfirmation.samples.ts';
import { orderReference } from './references.ts';

const siteUrl = process.env.SITE_URL ?? 'http://localhost:3100';

export const orderConfirmation = defineEmail({
  load: async (
    _context,
    { orderId }: { orderId: string },
  ): Promise<OrderConfirmationProps> => ({
    siteUrl,
    order: await shop.actions.getOrder(orderId),
  }),
  to: ({ order }) => order.email,
  subject: ({ order }) => `Your order #${order.number}`,
  template: () => import('./OrderConfirmation.tsx'),
  samples: orderConfirmationSamples,
  reference: ({ orderId }) => orderReference(orderId),
});

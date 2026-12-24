import { defineDocument } from '@tradk/pdf';
import shop from '@tradk/shop';

import type { OrderSummaryProps } from './OrderSummary.tsx';
import { orderSamples } from './samples.ts';

export const orderSummary = defineDocument({
  load: async (
    _context,
    { orderId }: { orderId: string },
  ): Promise<OrderSummaryProps> => ({
    order: await shop.actions.getOrder(orderId),
  }),
  filename: ({ order }) => `order-${order.number}.pdf`,
  template: () => import('./OrderSummary.tsx'),
  samples: orderSamples,
});

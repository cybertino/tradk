import { defineAction } from '@tradk/framework';

import { closeOrder } from '../internal/closeOrder.js';
import { takeItems } from '../internal/stock.js';

/**
 * For when the customer has the items: they're taken out of stock. Does nothing
 * if it's completed already, and fails if it's cancelled.
 */
export const completeOrder = defineAction(async ({ db }, id: string) => {
  const quoteId = await closeOrder({ id, status: 'completed' });

  if (quoteId) {
    await takeItems(quoteId);
  }

  return { id };
});

import { defineAction } from '@tradk/framework';

import { closeOrder } from '../closeOrder.js';
import { takeItems } from '../stock.js';

/**
 * For when the customer has the items: they're taken out of stock. Does nothing
 * if it's completed already, and fails if it's cancelled.
 */
export const completeOrder = defineAction(async ({ db }, id: string) => {
  const quoteId = await closeOrder(db, id, 'completed');

  if (quoteId) {
    await takeItems(db, quoteId);
  }

  return { id };
});

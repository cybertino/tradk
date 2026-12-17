import { defineAction } from '@tradk/framework';

import { closeOrder } from '../closeOrder.js';
import { releaseItems } from '../stock.js';

/**
 * Cancels an open order: its items can be sold again. Does nothing if it's
 * cancelled already, and fails if it's completed.
 */
export const cancelOrder = defineAction(async ({ db }, id: string) => {
  const quoteId = await closeOrder(db, id, 'cancelled');

  if (quoteId) {
    await releaseItems(db, quoteId);
  }

  return { id };
});

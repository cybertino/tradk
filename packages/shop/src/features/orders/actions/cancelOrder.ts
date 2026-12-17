import { defineAction } from '@tradk/framework';

import { closeOrder } from '../internal/closeOrder.js';
import { releaseItems } from '../internal/stock.js';

/**
 * Cancels an open order: its items can be sold again. Does nothing if it's
 * cancelled already, and fails if it's completed.
 */
export const cancelOrder = defineAction(async ({ db }, id: string) => {
  const quoteId = await closeOrder({ id, status: 'cancelled' });

  if (quoteId) {
    await releaseItems(quoteId);
  }

  return { id };
});

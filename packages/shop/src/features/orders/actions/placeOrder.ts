import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { activeQuote, touchQuote } from '../../quotes/activeQuotes.js';
import { orderFromQuote } from '../orderFromQuote.js';
import { Orders } from '../tables/index.js';

/**
 * Orders a quote that isn't paid online, e.g. with cash on delivery. Fails if
 * the quote is cancelled or expired, as its items may be sold by now. If it's
 * ordered already, returns that order.
 */
export const placeOrder = defineAction(async ({ db }, quoteId: string) => {
  const quote = await touchQuote(db, quoteId);

  const existing = await db
    .query(Orders)
    .where((t) => eq(t.quoteId, quoteId))
    .first();

  if (existing) {
    return { id: existing.id, number: existing.number };
  }

  if (!(await activeQuote(db, quoteId))) {
    throw new Error(`Quote "${quoteId}" is ${quote.cancelledAt ? 'cancelled' : 'expired'}.`);
  }

  return orderFromQuote(db, quote);
});

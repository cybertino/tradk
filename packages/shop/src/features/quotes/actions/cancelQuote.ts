import { eq } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { shopError } from '../../../shared/utils/shopError.js';
import { Orders } from '../../orders/tables/index.js';
import { lockQuote } from '../internal/lockQuote.js';
import { Quotes } from '../tables/index.js';

/**
 * For when the customer goes back to the cart: it can be changed again, and the
 * items aren't kept in stock any more. Cancel the payment at its provider
 * first. Does nothing if the quote is cancelled already, and fails if it's
 * ordered.
 */
export const cancelQuote = defineAction(async ({ db }, id: string) => {
  const quote = await lockQuote(id);

  if (quote.cancelledAt) {
    return { id };
  }

  const order = await db
    .query(Orders)
    .where((t) => eq(t.quoteId, id))
    .first();

  if (order) {
    throw shopError('QUOTE_ORDERED', `Quote "${id}" is ordered already.`, {
      quoteId: id,
    });
  }

  await db
    .update(Quotes)
    .set({ cancelledAt: new Date() })
    .where((t) => eq(t.id, id));

  return { id };
});

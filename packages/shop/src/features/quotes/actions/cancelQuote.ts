import { and, eq, isNull } from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { found } from '../../../shared/found.js';
import { Quotes } from '../tables/index.js';

/**
 * For when the customer goes back to the cart: it can be changed again, and the
 * items aren't kept in stock any more. Cancel the payment at its provider
 * first. Does nothing if the quote is cancelled already.
 */
export const cancelQuote = defineAction(async ({ db }, id: string) => {
  const quote = await db
    .query(Quotes)
    .where((t) => eq(t.id, id))
    .first();

  found(quote, 'Quote', id);

  await db
    .update(Quotes)
    .set({ cancelledAt: new Date() })
    .where((t) => and(eq(t.id, id), isNull(t.cancelledAt)));

  return { id };
});

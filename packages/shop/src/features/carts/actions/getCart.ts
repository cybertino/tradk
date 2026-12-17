import { defineAction } from '@tradk/framework';

import { activeQuoteOf } from '../../quotes/internal/activeQuotes.js';
import { cartContents } from '../internal/cartContents.js';

/**
 * A cart with what it costs now, in the currency's smallest unit. Items with a
 * `problem` are in the total too: they have to be changed or removed to order.
 *
 * With a `quoteId` it's being paid, and can't be changed until that quote
 * expires or is cancelled. With a `checkedOutAt` it's ordered: start a new one.
 */
export const getCart = defineAction(async ({ db }, id: string) => {
  const cart = await cartContents(id);
  const quote = await activeQuoteOf(id);

  return { ...cart, quoteId: quote?.id ?? null };
});
